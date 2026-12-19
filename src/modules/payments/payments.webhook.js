import { env } from "../../config/env.js";
import { stripe } from "../../config/stripe.js";
import { syncBookingWithSession } from "./payments.helpers.js";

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

  // Payment completed, or the checkout expired: copy Stripe's state
  // onto the booking.
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.expired"
  ) {
    await syncBookingWithSession(event.data.object);
  }

  // Always answer quickly so Stripe stops retrying.
  return res.json({ received: true });
}
