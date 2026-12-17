import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";
import servicesRoutes from "./modules/services/services.routes.js";
import { sendSuccess } from "./utils/response.js";

const app = express();

// ---------- Middleware ----------
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

// ---------- Routes ----------
app.get("/", (req, res) => sendSuccess(res, null, "Car wash API is running"));

app.use("/services", servicesRoutes);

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
