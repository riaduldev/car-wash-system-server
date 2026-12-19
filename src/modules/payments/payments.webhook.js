import { bookingCollection } from "../../config/db.js";
import { env } from "../../config/env.js";
import { stripe } from "../../config/stripe.js";

/**
 * POST /payments/webhook
 *
 * Stripe calls this after a payment. The body is raw (see index.js),
 * because the signature is checked against the exact bytes Stripe sent.
 */
export async function stripeWebhook(req, res) {
  const signature = req.headers["stripe-signature"];

  if (!env.stripeWebhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return res
      .status(500)
      .json({ success: false, message: "Webhook secret is not configured" });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      env.stripeWebhookSecret,
    );
  } catch (error) {
    // Invalid signature: answer 400 so Stripe reports it.
    return res
      .status(400)
      .json({ success: false, message: `Webhook error: ${error.message}` });
  }

  // Payment complete: mark the booking as paid.
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;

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

  // The user closed the checkout without paying.
  if (event.type === "checkout.session.expired") {
    const session = event.data.object;

    await bookingCollection.updateOne(
      { stripeSessionId: session.id },
      {
        $set: {
          paymentStatus: "cancelled",
          bookingStatus: "cancelled",
          updatedAt: new Date(),
        },
      },
    );
  }

  // Always answer quickly so Stripe stops retrying.
  return res.json({ received: true });
}
