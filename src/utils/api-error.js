/**
 * Error with an HTTP status code.
 * Throw it from a route, e.g. `throw new ApiError(404, "Service not found")`,
 * and the central error handler will send the right response.
 */
export class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
  }
}
