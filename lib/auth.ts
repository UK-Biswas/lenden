import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { MongoClient } from "mongodb";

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

const client =
  globalForAuth._lendenMongo ??
  new MongoClient(process.env.BETTER_AUTH_DB_URL as string);

if (process.env.NODE_ENV !== "production") {
  globalForAuth._lendenMongo = client;
}

const db = client.db("lenden");

export const auth = betterAuth({
  appName: "Lenden.com",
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
    },
  },
  user: {
    modelName: "users",
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
      },
      sellerStatus: {
        type: "string",
        required: false,
      },
      isBanned: {
        type: "boolean",
        required: false,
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
        defaultValue: [],
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          const requested = (user as Record<string, unknown>).role;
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
