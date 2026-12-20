import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";
import bookingsRoutes from "./modules/bookings/bookings.routes.js";
import paymentsRoutes from "./modules/payments/payments.routes.js";
import { stripeWebhook } from "./modules/payments/payments.webhook.js";
import servicesRoutes from "./modules/services/services.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import { sendSuccess } from "./utils/response.js";

const app = express();

// ---------- Middleware ----------
app.use(cors({ origin: env.clientOrigin }));

// Stripe webhook needs the RAW body to verify the signature,
// so it must be registered before express.json().
app.post(
  "/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook,
);

app.use(express.json());

// ---------- Routes ----------
app.get("/", (req, res) => sendSuccess(res, null, "Car wash API is running"));

app.use("/services", servicesRoutes);
app.use("/payments", paymentsRoutes);
app.use("/bookings", bookingsRoutes);
app.use("/users", usersRoutes);

// ---------- 404 + error handling (must stay last) ----------
app.use(notFoundHandler);
app.use(errorHandler);

// ---------- Startup ----------
async function start() {
  await connectDB();

  app.listen(env.port, () => {
    console.log(`Car wash server listening on http://localhost:${env.port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
