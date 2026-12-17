import { MongoClient } from "mongodb";
import { env } from "./env.js";

const client = new MongoClient(env.mongoUri);
const db = client.db("car-wash-system");
let connectionPromise;

/**
 * Connect once at startup and reuse the connection everywhere.
 */
export async function connectDB() {
  if (!connectionPromise) {
    connectionPromise = client
      .connect()
      .then(() => {
        console.log("MongoDB connected");
        return db;
      })
      .catch((error) => {
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}

/** Collection handles can be created before the client connects. */
export const usersCollection = db.collection("users");
export const servicesCollection = db.collection("services");
export const bookingCollection = db.collection("bookings");

/** Only used for tests / graceful shutdown. */
export async function disconnectDB() {
  await client.close();
  connectionPromise = undefined;
}
