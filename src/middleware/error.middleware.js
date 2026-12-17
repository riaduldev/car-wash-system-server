import { sendError } from "../utils/response.js";

/** 404 handler for unknown routes. */
export function notFoundHandler(req, res) {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
}

/**
 * Central error handler - always the last middleware.
 *
 * Express 5 forwards rejected promises from async handlers here
 * automatically, so routes do not need try/catch.
 */
// `next` must stay in the signature: Express only treats a
// 4-argument middleware as an error handler.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // If the response already started, let Express finish it.
  if (res.headersSent) return next(err);

  const statusCode = err.statusCode || 500;

  // Hide internal details for 500s in production; show them while developing.
  const message =
    statusCode < 500 || process.env.NODE_ENV === "development"
      ? err.message
      : "Internal server error";

  if (statusCode >= 500) console.error(err);

  return sendError(res, message, statusCode);
}
