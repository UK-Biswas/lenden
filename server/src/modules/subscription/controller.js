import { ObjectId } from "mongodb";
import { getClientBaseUrl, getStripe, getStripeCurrency } from "../../utils/stripe.js";
import { httpError, isValidId } from "../../utils/helpers.js";
import { notify } from "../notification/service.js";
import {
  PREMIUM_DURATION_DAYS,
  claimSubscriptionPayment,
  getPremiumPriceBdt,
  getSellerSubscriptionStatus,
  getSubscriptionPaymentBySession,
  isPremiumActive,
  markSubscriptionPaymentProcessed,
  releaseSubscriptionPaymentClaim,
  userCollectionRef,
} from "./model.js";

function buildPremiumSessionMetadata(userId, days) {
  return {
    purpose: "seller_premium",
    userId: String(userId),
    plan: "premium",
    days: String(days),
  };
}

export async function getSubscriptionStatus(req, res) {
  res.json(await getSellerSubscriptionStatus(req.user));
}

export async function createSubscriptionCheckoutSession(req, res) {
  const stripe = getStripe();
  const priceBdt = getPremiumPriceBdt();
  const days = PREMIUM_DURATION_DAYS;
  const clientURL = getClientBaseUrl();
  const currency = getStripeCurrency();

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email || undefined,
    line_items: [
      {
        price_data: {
          currency,
          product_data: {
            name: "Lenden Seller Premium",
            description: `Unlimited listings for ${days} days`,
          },
          unit_amount: Math.round(priceBdt * 100),
        },
        quantity: 1,
      },
    ],
    metadata: buildPremiumSessionMetadata(req.userId, days),
    success_url: `${clientURL}/dashboard/seller/subscription?premium_session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientURL}/dashboard/seller/subscription?premium_cancelled=1`,
  });

  res.json({ url: session.url, sessionId: session.id, amount: priceBdt, durationDays: days });
}

/**
 * Activates or extends a seller's Premium access from a Stripe Checkout
 * session that has already been verified as paid. Idempotent per session ID
 * via the unique subscriptionPayments.sessionId claim.
 */
export async function activatePremiumFromSession(session) {
  const sessionId = session?.id;
  const metadata = session?.metadata || {};
  if (!sessionId || metadata.purpose !== "seller_premium" || !isValidId(metadata.userId)) {
    throw httpError(400, "Invalid premium subscription payment session");
  }
  if (session.payment_status !== "paid") {
    return { processed: false, paid: false };
  }

  const userId = metadata.userId;
  const existing = await getSubscriptionPaymentBySession(sessionId);
  if (existing?.status === "processed") {
    return { processed: false, alreadyProcessed: true, userId, premiumUntil: existing.premiumUntil || null };
  }

  const claimed = await claimSubscriptionPayment({
    sessionId,
    userId,
    amount: session.amount_total,
    currency: session.currency || getStripeCurrency(),
  });
  if (!claimed) {
    const processed = await getSubscriptionPaymentBySession(sessionId);
    return {
      processed: false,
      alreadyProcessed: processed?.status === "processed",
      userId,
      premiumUntil: processed?.premiumUntil || null,
    };
  }

  try {
    const user = await userCollectionRef().findOne({ _id: new ObjectId(userId) });
    if (!user) throw httpError(404, "Seller account not found");

    const requestedDays = parseInt(metadata.days, 10);
    const days =
      Number.isFinite(requestedDays) && requestedDays >= 1 && requestedDays <= 366
        ? requestedDays
        : PREMIUM_DURATION_DAYS;
    const now = new Date();
    const currentUntil = user.premiumUntil ? new Date(user.premiumUntil) : null;
    const baseTime = currentUntil && currentUntil.getTime() > now.getTime() ? currentUntil.getTime() : now.getTime();
    const premiumUntil = new Date(baseTime + days * 24 * 60 * 60 * 1000);

    await userCollectionRef().updateOne(
      { _id: user._id },
      {
        $set: {
          premiumPlan: "premium",
          premiumUntil,
          premiumStartedAt: user.premiumStartedAt || now,
          premiumUpdatedAt: now,
          updatedAt: now,
        },
      }
    );
    await markSubscriptionPaymentProcessed(sessionId, {
      transactionId: session.payment_intent?.toString() || sessionId,
      premiumUntil,
      processedAt: now,
    });

    await notify(user._id, {
      type: "subscription_activated",
      title: "Premium subscription activated",
      message: `Your Lenden Seller Premium plan is active until ${premiumUntil.toISOString().slice(0, 10)}. You can now publish unlimited listings.`,
      link: "/dashboard/seller/subscription",
      meta: { premiumUntil: premiumUntil.toISOString() },
    }).catch(() => undefined);

    return { processed: true, paid: true, userId, premiumUntil };
  } catch (error) {
    await releaseSubscriptionPaymentClaim(sessionId).catch(() => undefined);
    throw error;
  }
}

export async function verifySubscriptionSession(req, res) {
  const sessionId = req.body?.sessionId;
  if (typeof sessionId !== "string" || !sessionId.trim()) {
    throw httpError(400, "sessionId is required");
  }
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId.trim());
  const metadata = session.metadata || {};
  if (metadata.purpose !== "seller_premium" || metadata.userId !== req.userId) {
    throw httpError(400, "This payment session does not belong to your seller account");
  }

  if (session.payment_status !== "paid") {
    const subscription = await getSellerSubscriptionStatus(req.user);
    return res.json({
      paid: false,
      active: subscription.premiumActive,
      message: "Premium payment is not confirmed yet. If you completed payment, wait a moment and refresh.",
      subscription,
    });
  }

  const activation = await activatePremiumFromSession(session);
  const freshUser = await userCollectionRef().findOne({ _id: new ObjectId(req.userId) });
  const subscription = freshUser
    ? await getSellerSubscriptionStatus(freshUser)
    : await getSellerSubscriptionStatus(req.user);
  res.json({
    paid: true,
    active: subscription.premiumActive,
    message: subscription.premiumActive
      ? activation?.alreadyProcessed
        ? "Premium subscription is already active"
        : "Premium subscription activated"
      : "Payment received. Premium activation is still processing; please refresh in a moment.",
    subscription,
  });
}

export { isPremiumActive };
