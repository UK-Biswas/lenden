import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { MongoClient } from "mongodb";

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
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  database: mongodbAdapter(db, { client }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID || "",
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET || "",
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
        before: async (user) => {
          const requested = (user as Record<string, unknown>).role;
          const role = requested === "seller" ? "seller" : "user";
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
