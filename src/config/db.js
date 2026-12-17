import { MongoClient } from "mongodb";
import { env } from "./env.js";

let client;
let db;

/**
 * Connect once at startup and reuse the connection everywhere.
 * Call getDB() inside routes to access collections.
 */
export async function connectDB() {
  if (db) return db;

  client = new MongoClient(env.mongoUri);
  await client.connect();
  db = client.db("car-wash-system");

  console.log("MongoDB connected");
  return db;
}

export function getDB() {
  if (!db) {
    throw new Error("Database is not connected yet. Call connectDB() first.");
  }
  return db;
}

/** Only used for tests / graceful shutdown. */
export async function disconnectDB() {
  await client?.close();
  client = undefined;
  db = undefined;
}
