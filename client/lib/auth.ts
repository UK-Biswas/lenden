import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { MongoClient, type Db } from "mongodb";

type AuthHookContext =
  | {
      path?: string | null;
      params?: Record<string, unknown> | null;
    }
  | null;

function isOAuthCallback(context: AuthHookContext) {
  return context?.path === "/callback/:id";
}

function isStrongPassword(password: string) {
  return password.length >= 6 && /[a-z]/.test(password) && /[A-Z]/.test(password);
}

const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.BETTER_AUTH_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

const authBaseUrl = (process.env.BETTER_AUTH_URL || appUrl).replace(/\/+$/, "");

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

// Only register Google when both credentials exist so Better Auth does not
// warn on startup or advertise a provider that cannot complete OAuth.
const socialProviders =
  googleClientId && googleClientSecret
    ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
    : {};

const globalForAuth = globalThis as unknown as { _lendenMongo?: MongoClient };
const mongoUri = process.env.BETTER_AUTH_DB_URL as string;

function createMongoClient() {
  const mongoClient = new MongoClient(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    maxPoolSize: 10,
  });
  const releaseClient = () => {
    if (globalForAuth._lendenMongo === mongoClient) {
      globalForAuth._lendenMongo = undefined;
    }
  };
  mongoClient.on("topologyClosed", releaseClient);
  mongoClient.on("close", releaseClient);
  return mongoClient;
}

function isClientOpen(mongoClient: MongoClient) {
  const topology = (
    mongoClient as unknown as { topology?: { isConnected?: () => boolean } }
  ).topology;
  if (!topology || typeof topology.isConnected !== "function") return true;
  return topology.isConnected();
}

function getMongoClient() {
  const existing = globalForAuth._lendenMongo;
  if (existing && isClientOpen(existing)) return existing;
  if (existing) globalForAuth._lendenMongo = undefined;
  const mongoClient = createMongoClient();
  globalForAuth._lendenMongo = mongoClient;
  return mongoClient;
}

// A failed initial MongoDB connection closes the driver topology permanently for
// that MongoClient instance. Delegate every operation to the active client and
// drop closed clients so a later request in the same serverless instance can
// reconnect instead of returning MongoTopologyClosedError forever.
const client = new Proxy({} as MongoClient, {
  get(_target, prop) {
    const active = getMongoClient();
    const value = Reflect.get(active, prop, active);
    return typeof value === "function" ? value.bind(active) : value;
  },
});

const db = new Proxy({} as Db, {
  get(_target, prop) {
    const database = getMongoClient().db("lenden");
    const value = Reflect.get(database, prop, database);
    return typeof value === "function" ? value.bind(database) : value;
  },
});

export const auth = betterAuth({
  appName: "Bechedaw.com",
  baseURL: authBaseUrl,
  trustedOrigins: Array.from(new Set([appUrl, authBaseUrl])),
  onAPIError: {
    errorURL: `${appUrl}/login`,
  },
  secret: process.env.BETTER_AUTH_SECRET,
  database: mongodbAdapter(db, { client }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  socialProviders,
  hooks: {
    before: async (ctx) => {
      const path = (ctx as { path?: string }).path || "";
      if (path.endsWith("/sign-up/email")) {
        const body = (ctx as { body?: { password?: unknown } }).body;
        const password = typeof body?.password === "string" ? body.password : "";
        if (!isStrongPassword(password)) {
          throw new APIError("BAD_REQUEST", {
            message:
              "Password must be at least 6 characters and include at least one uppercase and one lowercase letter.",
          });
        }
      }
      if (path.endsWith("/update-user")) {
        const body = (ctx as { body?: Record<string, unknown> }).body;
        const protectedFields = ["role", "sellerStatus", "isBanned", "wishlist", "signupRole"];
        for (const field of protectedFields) {
          if (body && Object.prototype.hasOwnProperty.call(body, field)) {
            throw new APIError("BAD_REQUEST", {
              message: `${field} cannot be updated from this endpoint`,
            });
          }
        }
      }
    },
  },
  user: {
    modelName: "users",
    additionalFields: {
      // Registration intent only. Never persisted as an authorization source;
      // the database hook below converts it to a validated role.
      signupRole: {
        type: "string",
        required: false,
        returned: false,
      },
      role: {
        type: "string",
        required: false,
        input: false,
        defaultValue: "user",
      },
      sellerStatus: {
        type: "string",
        required: false,
        input: false,
      },
      isBanned: {
        type: "boolean",
        required: false,
        input: false,
        defaultValue: false,
      },
      phone: {
        type: "string",
        required: false,
      },
      address: {
        type: "string",
        required: false,
      },
      profileImage: {
        type: "string",
        required: false,
      },
      businessName: {
        type: "string",
        required: false,
      },
      businessDescription: {
        type: "string",
        required: false,
      },
      wishlist: {
        type: "string[]",
        required: false,
        input: false,
        defaultValue: [],
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          const requested = (user as Record<string, unknown>).signupRole;
          // Google OAuth sign-in/sign-up is for buyer accounts only.
          const role = isOAuthCallback(context)
            ? "user"
            : requested === "seller"
              ? "seller"
              : "user";
          return {
            data: {
              ...user,
              role,
              signupRole: null,
              sellerStatus: role === "seller" ? "pending" : null,
              isBanned: false,
              wishlist: [],
            } as typeof user,
          };
        },
      },
    },
  },
  plugins: [
    jwt({
      jwt: {
        issuer: process.env.JWT_ISSUER || appUrl,
        audience: process.env.JWT_AUDIENCE || appUrl,
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          name: user.name,
          role: (user as Record<string, unknown>).role,
        }),
      },
    }),
  ],
});
