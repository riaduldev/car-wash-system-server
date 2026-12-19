import { Router } from "express";
import { bookingCollection } from "../../config/db.js";
import { verifyToken } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { sendSuccess } from "../../utils/response.js";

const router = Router();

/**
 * GET /bookings - role scoped list:
 * - user: only their own bookings
 * - branchManager: only their branch's bookings
 * - admin: everything
 */
router.get("/", verifyToken, async (req, res) => {
  const filter = {};

  if (req.user.role === "user") {
    filter.userId = req.user.id;
  } else if (req.user.role === "branchManager") {
    // No branch assigned -> nothing to show.
    if (!req.user.branch) return sendSuccess(res, [], "Bookings loaded");
    filter.branch = req.user.branch;
  }

  const bookings = await bookingCollection
    .find(filter)
    .sort({ createdAt: -1 })
    .toArray();

  return sendSuccess(res, bookings, "Bookings loaded");
});

/**
 * GET /bookings/session/:sessionId - one booking by Stripe session id.
 * Used by /booking/success to show the real payment status.
 */
router.get("/session/:sessionId", verifyToken, async (req, res) => {
  const booking = await bookingCollection.findOne({
    stripeSessionId: req.params.sessionId,
  });

  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }

  const isOwner = booking.userId === req.user.id;
  const isBranchOwner =
    req.user.role === "branchManager" && booking.branch === req.user.branch;

  if (req.user.role !== "admin" && !isOwner && !isBranchOwner) {
    throw new ApiError(403, "You do not have permission to view this booking");
  }

  return sendSuccess(res, booking, "Booking loaded");
});

export default router;
