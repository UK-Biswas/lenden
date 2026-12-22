import { MongoClient } from "mongodb";
import { initializeDatabase } from "./init.js";

const DATABASE_NAME = process.env.DB_NAME || "lenden";

let client;
let database;
let connectionPromise;

export async function connectDB() {
  if (database) return database;

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (!connectionPromise) {
    client = new MongoClient(process.env.MONGODB_URI);
    connectionPromise = client
      .connect()
      .then(async () => {
        database = client.db(DATABASE_NAME);
        await initializeDatabase(database);
        console.log(`Connected to MongoDB database: ${DATABASE_NAME}`);
        return database;
      })
      .catch((error) => {
        client = undefined;
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}

export function getDB() {
  if (!database) {
    throw new Error("Database is not connected. Call connectDB() first.");
  }
  return database;
}

export function getClient() {
  return client;
}
