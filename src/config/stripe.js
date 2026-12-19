import Stripe from "stripe";
import { env } from "./env.js";

/** Shared Stripe client. The secret key never leaves the server. */
export const stripe = new Stripe(env.stripeSecretKey);
