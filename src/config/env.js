import "dotenv/config";

/**
 * All environment variables used by the server, in one place.
 * Values come from .env (see .env.example).
 */
export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_DB_URI,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
  betterAuthUrl: process.env.BETTER_AUTH_URL,
  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
};

// Fail early with a clear message instead of a cryptic error later.
if (!env.mongoUri) {
  throw new Error(
    "MONGO_DB_URI is not set. Copy .env.example to .env and fill it in.",
  );
}
if (!env.betterAuthUrl) {
  throw new Error(
    "BETTER_AUTH_URL is not set. Copy .env.example to .env and fill it in.",
  );
}
if (!env.stripeSecretKey) {
  throw new Error(
    "STRIPE_SECRET_KEY is not set. Copy .env.example to .env and fill it in.",
  );
}
