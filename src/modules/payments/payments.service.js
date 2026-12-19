import { bookingCollection } from "../../config/db.js";

/**
 * Marks the booking of a paid Stripe session as paid/confirmed.
 *
 * Shared by the webhook (Stripe calls us) and by the success page
 * verification (the redirect can arrive before the webhook).
 */
export async function confirmBookingPayment(session) {
  await bookingCollection.updateOne(
    { stripeSessionId: session.id },
    {
      $set: {
        paymentStatus: "paid",
        bookingStatus: "confirmed",
        stripePaymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : (session.payment_intent?.id ?? null),
        updatedAt: new Date(),
      },
    },
  );
}
