import { bookingCollection } from "../../config/db.js";
import { ApiError } from "../../utils/api-error.js";

/**
 * Loads a booking by its Stripe session id and checks that the user
 * may see/change it (owner, its branch manager, or admin).
 */
export async function findBookingForUser(sessionId, user) {
  if (!sessionId) {
    throw new ApiError(400, "sessionId is required");
  }

  const booking = await bookingCollection.findOne({
    stripeSessionId: sessionId,
  });
  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }

  const isOwner = booking.userId === user.id;
  const isBranchOwner =
    user.role === "branchManager" && booking.branch === user.branch;

  if (user.role !== "admin" && !isOwner && !isBranchOwner) {
    throw new ApiError(403, "You do not have permission to change this booking");
  }

  return booking;
}

/**
 * Copies Stripe's session state onto the booking document.
 * Used by the webhook and by the success page.
 */
export async function syncBookingWithSession(session) {
  const update = { updatedAt: new Date() };

  if (session.payment_status === "paid") {
    update.paymentStatus = "paid";
    update.bookingStatus = "confirmed";
    update.stripePaymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : (session.payment_intent?.id ?? null);
  } else if (session.status === "expired") {
    update.paymentStatus = "cancelled";
    update.bookingStatus = "cancelled";
  } else {
    // Still open/unpaid - nothing to change yet.
    return;
  }

  await bookingCollection.updateOne(
    { stripeSessionId: session.id },
    { $set: update },
  );
}
