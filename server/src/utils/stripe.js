import Stripe from "stripe";
import { httpError } from "./helpers.js";

let stripeClient;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw httpError(503, "Stripe is not configured. Add STRIPE_SECRET_KEY to the server environment.");
  if (!stripeClient) stripeClient = new Stripe(key);
  return stripeClient;
}

export function getClientBaseUrl() {
  return (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function getStripeCurrency() {
  return (process.env.STRIPE_CURRENCY || "bdt").toLowerCase();
}
