import { Router } from "express";
import { ObjectId } from "mongodb";
import { bookingCollection, servicesCollection } from "../../config/db.js";
import { env } from "../../config/env.js";
import { stripe } from "../../config/stripe.js";
import { verifyToken } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { sendSuccess } from "../../utils/response.js";
import {
  findBookingForUser,
  syncBookingWithSession,
} from "./payments.helpers.js";

const router = Router();

/**
 * POST /payments/create-checkout-session
 * Body: { serviceId }
 *
 * Signed-in users only. The booking's owner comes from the verified
 * token (req.user), never from the body.
 *
 * 1. service ta database e ache kina dekhi
 * 2. ekta pending booking create kori
 * 3. Stripe Checkout session bani
 * 4. checkout URL client ke return kori (client oikane redirect korbe)
 */
router.post("/create-checkout-session", verifyToken, async (req, res) => {
  const { serviceId } = req.body;

  if (!serviceId || !ObjectId.isValid(serviceId)) {
    throw new ApiError(400, "A valid serviceId is required");
  }

  const service = await servicesCollection.findOne({
    _id: new ObjectId(serviceId),
  });

  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  if (typeof service.price !== "number" || service.price <= 0) {
    throw new ApiError(400, "Service has an invalid price");
  }

  // Ekjon user ek service er jonno ekbar i pay korte parbe:
  // pending ba paid booking thakle notun checkout session banano hobe na.
  const existingBooking = await bookingCollection.findOne({
    userId: req.user.id,
    serviceId: service._id.toString(),
    paymentStatus: { $in: ["pending", "paid"] },
  });

  if (existingBooking) {
    throw new ApiError(
      409,
      existingBooking.paymentStatus === "paid"
        ? "You have already paid for this service."
        : "You already have a pending payment for this service.",
    );
  }

  const now = new Date();

  // Simple booking document (see AGENTS.md for the field list).
  const booking = {
    userId: req.user.id,
    userEmail: req.user.email,
    serviceId: service._id.toString(),
    serviceName: service.name,
    branch: service.branch,
    bookingDate: null,
    slot: null,
    paymentStatus: "pending",
    bookingStatus: "pending",
    stripeSessionId: null,
    stripePaymentIntentId: null,
    createdAt: now,
    updatedAt: now,
  };

  const bookingResult = await bookingCollection.insertOne(booking);

  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      // The signed-in user's email is already filled in on the Stripe
      // payment page (they can still edit it there if needed).
      customer_email: req.user.email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: service.name,
              description: service.description,
            },
            // Stripe expects the smallest currency unit (cents) as an integer.
            unit_amount: Math.round(service.price * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${env.clientOrigin}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.clientOrigin}/booking/cancel?session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        // Metadata values must be strings.
        bookingId: bookingResult.insertedId.toString(),
        serviceId: service._id.toString(),
      },
    });
  } catch (error) {
    // Stripe fail korle pending booking ta rekhe na dei.
    await bookingCollection.deleteOne({ _id: bookingResult.insertedId });
    throw error;
  }

  // Keep the Stripe session on the booking so the webhook can find it.
  await bookingCollection.updateOne(
    { _id: bookingResult.insertedId },
    { $set: { stripeSessionId: session.id, updatedAt: new Date() } },
  );

  return sendSuccess(
    res,
    { checkoutUrl: session.url },
    "Checkout session created",
  );
});

/**
 * POST /payments/verify-session
 * Body: { sessionId }
 *
 * Called by /booking/success: asks Stripe for the session and updates
 * the booking, so the page is correct even if the webhook is late
 * (or not configured in local development).
 */
router.post("/verify-session", verifyToken, async (req, res) => {
  const { sessionId } = req.body;
  const booking = await findBookingForUser(sessionId, req.user);

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  await syncBookingWithSession(session);

  const updated = await bookingCollection.findOne({ _id: booking._id });
  return sendSuccess(res, updated, "Booking verified");
});

/**
 * POST /payments/cancel-session
 * Body: { sessionId }
 *
 * Called by /booking/cancel: marks a pending booking as cancelled.
 */
router.post("/cancel-session", verifyToken, async (req, res) => {
  const { sessionId } = req.body;
  const booking = await findBookingForUser(sessionId, req.user);

  // Never cancel a booking that was already paid.
  if (booking.paymentStatus === "pending") {
    await bookingCollection.updateOne(
      { _id: booking._id },
      {
        $set: {
          paymentStatus: "cancelled",
          bookingStatus: "cancelled",
          updatedAt: new Date(),
        },
      },
    );
  }

  const updated = await bookingCollection.findOne({ _id: booking._id });
  return sendSuccess(res, updated, "Booking cancelled");
});

export default router;
