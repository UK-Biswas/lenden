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

function isOAuthCallbackFrom(context: AuthHookContext, provider: string) {
  return isOAuthCallback(context) && context?.params?.id === provider;
}

const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.BETTER_AUTH_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

const authBaseUrl = (process.env.BETTER_AUTH_URL || appUrl).replace(/\/+$/, "");

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
const facebookClientId = process.env.FACEBOOK_CLIENT_ID?.trim();
const facebookClientSecret = process.env.FACEBOOK_CLIENT_SECRET?.trim();

// Only register a provider when both credentials exist so Better Auth does not
// warn on startup or advertise providers that cannot complete OAuth.
const socialProviders = {
  ...(googleClientId && googleClientSecret
    ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
    : {}),
  ...(facebookClientId && facebookClientSecret
    ? { facebook: { clientId: facebookClientId, clientSecret: facebookClientSecret } }
    : {}),
};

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
          // Social sign-in/sign-up (including Facebook) is for buyer accounts only.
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
    session: {
      create: {
        before: async (session, context) => {
          if (!context || !isOAuthCallbackFrom(context, "facebook")) return;
          const existingUser = await context.context.internalAdapter.findUserById(String(session.userId));
          const account = existingUser as { role?: string; isBanned?: boolean } | null;
          if (account?.isBanned) {
            throw new APIError("FORBIDDEN", {
              message: "Your account has been banned. Please contact support@lenden.com.",
            });
          }
          const role = account?.role;
          if (role && role !== "user") {
            throw new APIError("FORBIDDEN", {
              message:
                "Facebook login is available for buyer accounts only. Please sign in with your email and password.",
            });
          }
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
