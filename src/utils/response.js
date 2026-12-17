/**
 * One response shape for the whole API:
 *
 *   success: { success: true,  message, data }
 *   error:   { success: false, message }
 */
export function sendSuccess(
  res,
  data = null,
  message = "Success",
  statusCode = 200,
) {
  return res.status(statusCode).json({ success: true, message, data });
}

export function sendError(res, message = "Something went wrong", statusCode = 500) {
  return res.status(statusCode).json({ success: false, message });
}
