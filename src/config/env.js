import "dotenv/config";

/**
 * All environment variables used by the server, in one place.
 * Values come from .env (see .env.example).
 */
export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_DB_URI,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
};

// Fail early with a clear message instead of a cryptic MongoDB error.
if (!env.mongoUri) {
  throw new Error(
    "MONGO_DB_URI is not set. Copy .env.example to .env and fill it in.",
  );
}
