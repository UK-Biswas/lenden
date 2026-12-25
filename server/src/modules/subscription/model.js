import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { httpError, isValidId } from "../../utils/helpers.js";
import { listingCollection } from "../listing/model.js";

export const FREE_LISTING_LIMIT = 5;
export const PREMIUM_DURATION_DAYS = 30;
export const DEFAULT_PREMIUM_PRICE_BDT = 500;
// Listings that occupy a seller's free listing slots. Sold, removed and
// rejected listings no longer count as published storefront products.
export const PUBLISHED_LISTING_STATUSES = ["pending", "approved", "active"];

export function subscriptionPaymentCollection() {
  return getDB().collection("subscriptionPayments");
}

export function userCollectionRef() {
  return getDB().collection("users");
}

export function getPremiumPriceBdt() {
  const configured = Number(process.env.PREMIUM_PRICE_BDT);
  if (Number.isFinite(configured) && configured > 0) {
    return Math.round(configured * 100) / 100;
  }
  return DEFAULT_PREMIUM_PRICE_BDT;
}

export function isPremiumActive(user) {
  if (!user?.premiumUntil) return false;
  const until = new Date(user.premiumUntil).getTime();
  return Number.isFinite(until) && until > Date.now();
}

export async function countPublishedListings(sellerId, excludeListingId) {
  const filter = {
    sellerId: new ObjectId(sellerId),
    status: { $in: PUBLISHED_LISTING_STATUSES },
  };
  if (excludeListingId) {
    if (!isValidId(String(excludeListingId))) throw httpError(400, "Invalid listing ID");
    filter._id = { $ne: new ObjectId(String(excludeListingId)) };
  }
  return listingCollection().countDocuments(filter);
}

export async function assertListingQuota(sellerId, { excludeListingId } = {}) {
  const seller = await userCollectionRef().findOne(
    { _id: new ObjectId(sellerId) },
    { projection: { premiumUntil: 1 } }
  );
  if (isPremiumActive(seller)) return { premiumActive: true };
  const publishedListings = await countPublishedListings(sellerId, excludeListingId);
  if (publishedListings >= FREE_LISTING_LIMIT) {
    throw httpError(
      403,
      `Free plan limit reached: you can publish up to ${FREE_LISTING_LIMIT} listings for free. Upgrade to Premium to post another listing.`
    );
  }
  return { premiumActive: false, publishedListings };
}

export async function getSellerSubscriptionStatus(user) {
  const publishedListings = await countPublishedListings(user._id);
  const premiumActive = isPremiumActive(user);
  return {
    plan: premiumActive ? "premium" : "free",
    premiumActive,
    premiumUntil: user.premiumUntil || null,
    freeListingLimit: FREE_LISTING_LIMIT,
    publishedListings,
    remainingFree: Math.max(0, FREE_LISTING_LIMIT - publishedListings),
    canPublish: premiumActive || publishedListings < FREE_LISTING_LIMIT,
    priceBdt: getPremiumPriceBdt(),
    durationDays: PREMIUM_DURATION_DAYS,
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  };
}

export function getSubscriptionPaymentBySession(sessionId) {
  return subscriptionPaymentCollection().findOne({ sessionId });
}

export async function claimSubscriptionPayment({ sessionId, userId, amount, currency }) {
  const now = new Date();
  const record = {
    _id: new ObjectId(),
    sessionId,
    userId: new ObjectId(userId),
    amount: Number.isFinite(Number(amount)) ? Number(amount) : 0,
    currency: currency || "bdt",
    status: "processing",
    createdAt: now,
    updatedAt: now,
  };
  try {
    const result = await subscriptionPaymentCollection().updateOne(
      { sessionId },
      { $setOnInsert: record },
      { upsert: true }
    );
    return result.upsertedCount === 1;
  } catch (error) {
    if (error?.code === 11000) return false;
    throw error;
  }
}

export async function releaseSubscriptionPaymentClaim(sessionId) {
  await subscriptionPaymentCollection().deleteOne({ sessionId, status: "processing" });
}

export async function markSubscriptionPaymentProcessed(sessionId, { transactionId, premiumUntil, processedAt }) {
  await subscriptionPaymentCollection().updateOne(
    { sessionId },
    {
      $set: {
        status: "processed",
        transactionId: transactionId || null,
        premiumUntil,
        processedAt,
        updatedAt: processedAt,
      },
    }
  );
}
