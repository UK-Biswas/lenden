import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { cleanString, escapeRegex, httpError, isValidId } from "../../utils/helpers.js";
import { listingCollection } from "../listing/model.js";
import { notify } from "../notification/service.js";

export const FREE_LISTING_LIMIT = 5;
export const PREMIUM_DURATION_DAYS = 30;
export const DEFAULT_PREMIUM_PRICE_BDT = 500;
export const DEFAULT_PREMIUM_PLAN_ID = "seller_premium";
export const DEFAULT_PREMIUM_PLAN_NAME = "Bechedaw Seller Premium";
export const DEFAULT_PREMIUM_PLAN_DESCRIPTION =
  "Unlock unlimited active listings and grow your store without the 5-listing Free plan limit.";
// Listings that occupy a free listing slot. Pending listings reserve a slot once
// submitted, while deactivated, sold, removed and rejected listings do not.
export const PUBLISHED_LISTING_STATUSES = ["pending", "approved", "active"];
// Listings that can be publicly visible when activated (and not deactivated).
export const ACTIVE_LISTING_STATUSES = ["approved", "active"];

export function subscriptionPaymentCollection() {
  return getDB().collection("subscriptionPayments");
}

export function premiumPlanCollection() {
  return getDB().collection("subscriptionPlans");
}

export function userCollectionRef() {
  return getDB().collection("users");
}

// Serializes listing-slot mutations (create, resubmit, admin approval, seller
// activate/deactivate and expiry reconciliation) for a single seller so two
// concurrent requests cannot both pass the free-plan limit check.
const listingQuotaLocks = new Map();

export function withSellerListingLock(sellerId, task) {
  const key = String(sellerId);
  const previous = listingQuotaLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const tail = previous.catch(() => undefined).then(() => current);
  listingQuotaLocks.set(key, tail);
  return previous
    .catch(() => undefined)
    .then(task)
    .finally(() => {
      release();
      if (listingQuotaLocks.get(key) === tail) listingQuotaLocks.delete(key);
    });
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

export function normalizePremiumPlan(doc = {}) {
  const configuredPrice = Number(doc?.priceBdt ?? process.env.PREMIUM_PRICE_BDT);
  const configuredDays = Number(doc?.durationDays);
  return {
    id: DEFAULT_PREMIUM_PLAN_ID,
    name: cleanString(doc?.name, 80) || DEFAULT_PREMIUM_PLAN_NAME,
    description:
      doc?.description !== undefined
        ? cleanString(doc.description, 500)
        : DEFAULT_PREMIUM_PLAN_DESCRIPTION,
    priceBdt:
      Number.isFinite(configuredPrice) && configuredPrice > 0
        ? Math.round(configuredPrice * 100) / 100
        : DEFAULT_PREMIUM_PRICE_BDT,
    durationDays:
      Number.isInteger(configuredDays) && configuredDays >= 1 && configuredDays <= 366
        ? configuredDays
        : PREMIUM_DURATION_DAYS,
    isActive: doc?.isActive !== false,
    freeListingLimit: FREE_LISTING_LIMIT,
    updatedAt: doc?.updatedAt || null,
  };
}

export async function getPremiumPlan() {
  const doc = await premiumPlanCollection().findOne({ _id: DEFAULT_PREMIUM_PLAN_ID });
  return normalizePremiumPlan(doc || {});
}

export async function ensurePremiumPlan() {
  const now = new Date();
  await premiumPlanCollection().updateOne(
    { _id: DEFAULT_PREMIUM_PLAN_ID },
    {
      $setOnInsert: {
        name: DEFAULT_PREMIUM_PLAN_NAME,
        description: DEFAULT_PREMIUM_PLAN_DESCRIPTION,
        priceBdt: getPremiumPriceBdt(),
        durationDays: PREMIUM_DURATION_DAYS,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );
  return getPremiumPlan();
}

export async function savePremiumPlan(input = {}, adminId) {
  const existing = await getPremiumPlan();
  const name = input.name !== undefined ? cleanString(input.name, 80) : existing.name;
  if (name.length < 2) throw httpError(400, "Plan name must be at least 2 characters");

  const description =
    input.description !== undefined ? cleanString(input.description, 500) : existing.description;

  const priceRaw = input.priceBdt !== undefined ? Number(input.priceBdt) : existing.priceBdt;
  if (!Number.isFinite(priceRaw) || priceRaw <= 0 || priceRaw > 10000000) {
    throw httpError(400, "Premium price must be a positive number up to 10,000,000 BDT");
  }
  const priceBdt = Math.round(priceRaw * 100) / 100;

  const daysRaw = input.durationDays !== undefined ? Number(input.durationDays) : existing.durationDays;
  if (!Number.isInteger(daysRaw) || daysRaw < 1 || daysRaw > 366) {
    throw httpError(400, "Premium duration must be a whole number between 1 and 366 days");
  }

  const isActive = input.isActive !== undefined ? Boolean(input.isActive) : existing.isActive;
  const now = new Date();
  await premiumPlanCollection().updateOne(
    { _id: DEFAULT_PREMIUM_PLAN_ID },
    {
      $set: {
        name,
        description,
        priceBdt,
        durationDays: daysRaw,
        isActive,
        updatedAt: now,
        ...(adminId ? { updatedBy: new ObjectId(adminId) } : {}),
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );
  return getPremiumPlan();
}

function sellerObjectId(sellerId) {
  const value = String(sellerId || "");
  if (!isValidId(value)) throw httpError(400, "Invalid seller ID");
  return new ObjectId(value);
}

function publishedFilter(sellerId, excludeListingId) {
  const filter = {
    sellerId: sellerObjectId(sellerId),
    status: { $in: PUBLISHED_LISTING_STATUSES },
    isActive: { $ne: false },
  };
  if (excludeListingId) {
    if (!isValidId(String(excludeListingId))) throw httpError(400, "Invalid listing ID");
    filter._id = { $ne: new ObjectId(String(excludeListingId)) };
  }
  return filter;
}

function activeFilter(sellerId) {
  return {
    sellerId: sellerObjectId(sellerId),
    status: { $in: ACTIVE_LISTING_STATUSES },
    isActive: { $ne: false },
  };
}

export async function countPublishedListings(sellerId, excludeListingId) {
  return listingCollection().countDocuments(publishedFilter(sellerId, excludeListingId));
}

export async function countActiveListings(sellerId, excludeListingId) {
  const filter = activeFilter(sellerId);
  if (excludeListingId) {
    if (!isValidId(String(excludeListingId))) throw httpError(400, "Invalid listing ID");
    filter._id = { $ne: new ObjectId(String(excludeListingId)) };
  }
  return listingCollection().countDocuments(filter);
}

export async function countInactiveListings(sellerId) {
  return listingCollection().countDocuments({
    sellerId: sellerObjectId(sellerId),
    status: { $in: ACTIVE_LISTING_STATUSES },
    isActive: false,
  });
}

export async function countAllListings(sellerId) {
  return listingCollection().countDocuments({ sellerId: sellerObjectId(sellerId) });
}

export async function assertListingQuota(sellerId, { excludeListingId } = {}) {
  const seller = await userCollectionRef().findOne(
    { _id: sellerObjectId(sellerId) },
    { projection: { premiumUntil: 1 } }
  );
  if (isPremiumActive(seller)) return { premiumActive: true };
  const publishedListings = await countPublishedListings(sellerId, excludeListingId);
  if (publishedListings >= FREE_LISTING_LIMIT) {
    throw httpError(
      403,
      `Free plan limit reached: you can have up to ${FREE_LISTING_LIMIT} active listings at a time. Deactivate a listing or upgrade to Premium to activate another listing.`
    );
  }
  return { premiumActive: false, publishedListings };
}

/**
 * Keeps a free seller within the 5 active listing limit. Listings beyond the
 * oldest five active listings are deactivated (never deleted) so the seller can
 * reactivate them after upgrading to Premium or deactivating another listing.
 */
export async function reconcileSellerActiveListings(sellerId, seller = null) {
  const oid = sellerObjectId(sellerId);
  return withSellerListingLock(oid, async () => {
    let user = seller;
    if (!user) {
      user = await userCollectionRef().findOne(
        { _id: oid },
        { projection: { premiumUntil: 1 } }
      );
    }
    if (isPremiumActive(user)) return { deactivated: 0 };

    const active = await listingCollection()
      .find(activeFilter(oid))
      .sort({ activatedAt: 1, createdAt: 1, _id: 1 })
      .project({ _id: 1 })
      .toArray();
    if (active.length <= FREE_LISTING_LIMIT) return { deactivated: 0 };

    const excessIds = active.slice(FREE_LISTING_LIMIT).map((item) => item._id);
    const now = new Date();
    const result = await listingCollection().updateMany(
      { _id: { $in: excessIds }, isActive: { $ne: false } },
      {
        $set: {
          isActive: false,
          deactivatedAt: now,
          deactivatedReason: "Free plan active listing limit",
          updatedAt: now,
        },
      }
    );
    return { deactivated: result.modifiedCount };
  });
}

/**
 * Reconciles every free seller that may have more than five active listings
 * (for example after a Premium subscription expires). Called before public
 * listing queries so expired Premium sellers never expose more than 5 active
 * listings to buyers.
 */
export async function reconcileExpiredPremiumSellers() {
  const now = new Date();
  // Only load sellers that are not currently Premium and actually have more
  // than five active listings, so public listing queries stay cheap.
  const rows = await userCollectionRef()
    .aggregate([
      {
        $match: {
          role: "seller",
          $or: [{ premiumUntil: null }, { premiumUntil: { $lte: now } }],
        },
      },
      {
        $lookup: {
          from: "listings",
          let: { sid: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$sellerId", "$$sid"] },
                    { $in: ["$status", ACTIVE_LISTING_STATUSES] },
                    { $ne: ["$isActive", false] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "activeCount",
        },
      },
      { $match: { "activeCount.count": { $gt: FREE_LISTING_LIMIT } } },
      { $project: { _id: 1 } },
    ])
    .toArray();
  let total = 0;
  for (const seller of rows) {
    const result = await reconcileSellerActiveListings(seller._id);
    total += result.deactivated || 0;
  }
  return total;
}

export async function getSellerSubscriptionStatus(user) {
  const premiumActive = isPremiumActive(user);
  if (!premiumActive) {
    await reconcileSellerActiveListings(user._id, user);
  }
  const [plan, publishedListings, activeListings, inactiveListings, totalListings] =
    await Promise.all([
      getPremiumPlan(),
      countPublishedListings(user._id),
      countActiveListings(user._id),
      countInactiveListings(user._id),
      countAllListings(user._id),
    ]);
  const canPublish = premiumActive || publishedListings < FREE_LISTING_LIMIT;
  return {
    plan: premiumActive ? "premium" : "free",
    planId: plan.id,
    planName: plan.name,
    planDescription: plan.description,
    planActive: plan.isActive,
    premiumActive,
    premiumUntil: user.premiumUntil || null,
    freeListingLimit: FREE_LISTING_LIMIT,
    maxActiveListings: premiumActive ? null : FREE_LISTING_LIMIT,
    publishedListings,
    activeListings,
    inactiveListings,
    totalListings,
    remainingFree: Math.max(0, FREE_LISTING_LIMIT - publishedListings),
    canPublish,
    canActivate: canPublish,
    priceBdt: plan.priceBdt,
    durationDays: plan.durationDays,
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

export async function markSubscriptionPaymentProcessed(
  sessionId,
  { transactionId, premiumUntil, processedAt, planName, durationDays, priceBdt }
) {
  await subscriptionPaymentCollection().updateOne(
    { sessionId },
    {
      $set: {
        status: "processed",
        transactionId: transactionId || null,
        premiumUntil,
        processedAt,
        updatedAt: processedAt,
        ...(planName ? { planName } : {}),
        ...(durationDays ? { durationDays } : {}),
        ...(priceBdt !== undefined ? { priceBdt } : {}),
      },
    }
  );
}

async function listingCountsForSeller(sellerId) {
  const oid = sellerObjectId(sellerId);
  const [row] = await listingCollection()
    .aggregate([
      { $match: { sellerId: oid } },
      {
        $group: {
          _id: null,
          totalListings: { $sum: 1 },
          activeListings: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $in: ["$status", ACTIVE_LISTING_STATUSES] },
                    { $ne: ["$isActive", false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          inactiveListings: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $in: ["$status", ACTIVE_LISTING_STATUSES] },
                    { $eq: ["$isActive", false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ])
    .toArray();
  return {
    totalListings: row?.totalListings || 0,
    activeListings: row?.activeListings || 0,
    inactiveListings: row?.inactiveListings || 0,
  };
}

export function normalizeAdminSellerSubscription(seller, counts = {}) {
  const premiumActive = isPremiumActive(seller);
  const premiumUntil = seller.premiumUntil || null;
  const subscriptionStatus = premiumActive
    ? "active"
    : premiumUntil || seller.premiumPlan === "premium"
      ? "expired"
      : "free";
  return {
    _id: String(seller._id),
    name: seller.name || "",
    email: seller.email || "",
    businessName: seller.businessName || "",
    sellerStatus: seller.sellerStatus || null,
    isBanned: Boolean(seller.isBanned),
    premiumPlan: seller.premiumPlan || "free",
    premiumPlanName: seller.premiumPlanName || null,
    premiumActive,
    subscriptionStatus,
    premiumUntil,
    premiumStartedAt: seller.premiumStartedAt || null,
    premiumUpdatedAt: seller.premiumUpdatedAt || null,
    activeListings: counts.activeListings || 0,
    inactiveListings: counts.inactiveListings || 0,
    totalListings: counts.totalListings || 0,
    freeListingLimit: FREE_LISTING_LIMIT,
    createdAt: seller.createdAt || null,
  };
}

export async function getAdminSubscriptionsData(query = {}) {
  await reconcileExpiredPremiumSellers();
  const [plan, users] = await Promise.all([
    getPremiumPlan(),
    userCollectionRef()
      .find({ role: "seller" }, { projection: { password: 0 } })
      .sort({ createdAt: -1 })
      .toArray(),
  ]);
  const ids = users.map((user) => user._id);
  const countRows = ids.length
    ? await listingCollection()
        .aggregate([
          { $match: { sellerId: { $in: ids } } },
          {
            $group: {
              _id: "$sellerId",
              totalListings: { $sum: 1 },
              activeListings: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ["$status", ACTIVE_LISTING_STATUSES] },
                        { $ne: ["$isActive", false] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              inactiveListings: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ["$status", ACTIVE_LISTING_STATUSES] },
                        { $eq: ["$isActive", false] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ])
        .toArray()
    : [];
  const countMap = new Map(countRows.map((row) => [String(row._id), row]));
  const allRows = users.map((user) =>
    normalizeAdminSellerSubscription(user, countMap.get(String(user._id)) || {})
  );
  const stats = {
    totalSellers: allRows.length,
    activePremium: allRows.filter((row) => row.premiumActive).length,
    expiredPremium: allRows.filter((row) => row.subscriptionStatus === "expired").length,
    freeSellers: allRows.filter((row) => row.subscriptionStatus === "free").length,
  };

  const term = cleanString(query.q, 100);
  const status = ["active", "expired", "free"].includes(String(query.status || ""))
    ? String(query.status)
    : "";
  const sellers = allRows.filter((row) => {
    if (status && row.subscriptionStatus !== status) return false;
    if (!term) return true;
    const regex = new RegExp(escapeRegex(term), "i");
    return regex.test(row.name) || regex.test(row.email) || regex.test(row.businessName);
  });
  return { plan, stats, sellers };
}

export async function setSellerSubscriptionByAdmin(sellerId, input = {}, adminId) {
  const oid = sellerObjectId(sellerId);
  const target = await userCollectionRef().findOne({ _id: oid, role: "seller" });
  if (!target) throw httpError(404, "Seller account not found");
  let action = input.action;
  if (!action && typeof input.premiumActive === "boolean") {
    action = input.premiumActive ? "activate" : "deactivate";
  }
  if (!["activate", "extend", "deactivate"].includes(action)) {
    throw httpError(400, "Subscription action must be activate, extend or deactivate");
  }

  const now = new Date();
  let plan = null;
  let premiumUntil = null;
  let days = 0;
  let wasActive = false;

  if (action === "deactivate") {
    await userCollectionRef().updateOne(
      { _id: oid },
      {
        $set: {
          premiumPlan: "free",
          premiumUntil: null,
          premiumUpdatedAt: now,
          premiumUpdatedBy: new ObjectId(adminId),
          updatedAt: now,
        },
      }
    );
  } else {
    plan = await getPremiumPlan();
    if (!plan.isActive) {
      throw httpError(
        400,
        "Premium plan is disabled. Enable it in Subscription Management before granting Premium."
      );
    }
    days = input.days !== undefined ? Number(input.days) : plan.durationDays;
    if (!Number.isInteger(days) || days < 1 || days > 366) {
      throw httpError(400, "Premium duration must be a whole number between 1 and 366 days");
    }
    wasActive = isPremiumActive(target);
    const currentUntil = target.premiumUntil ? new Date(target.premiumUntil) : null;
    const baseTime =
      currentUntil && Number.isFinite(currentUntil.getTime()) && currentUntil.getTime() > now.getTime()
        ? currentUntil.getTime()
        : now.getTime();
    premiumUntil = new Date(baseTime + days * 24 * 60 * 60 * 1000);
    await userCollectionRef().updateOne(
      { _id: oid },
      {
        $set: {
          premiumPlan: "premium",
          premiumPlanName: plan.name,
          premiumUntil,
          premiumStartedAt: target.premiumStartedAt || now,
          premiumUpdatedAt: now,
          premiumUpdatedBy: new ObjectId(adminId),
          updatedAt: now,
        },
      }
    );
  }

  const fresh = await userCollectionRef().findOne({ _id: oid });
  if (action === "deactivate") {
    await reconcileSellerActiveListings(oid, fresh);
  }
  const counts = await listingCountsForSeller(oid);
  const seller = normalizeAdminSellerSubscription(fresh, counts);

  if (action === "deactivate") {
    await notify(oid, {
      type: "subscription_deactivated",
      title: "Premium subscription revoked",
      message:
        "An administrator moved your account to the Free plan. You can keep up to 5 active listings; extra listings were deactivated and remain saved.",
      link: "/dashboard/seller/subscription",
      meta: { action: "deactivate" },
    });
  } else {
    await notify(oid, {
      type: "subscription_activated",
      title: wasActive ? "Premium subscription extended" : "Premium subscription activated",
      message: `An administrator ${wasActive ? "extended" : "activated"} your ${plan.name} plan for ${days} day${days === 1 ? "" : "s"}${
        premiumUntil ? ` until ${premiumUntil.toISOString().slice(0, 10)}` : ""
      }. You can now have unlimited active listings.`,
      link: "/dashboard/seller/subscription",
      meta: { action, premiumUntil: premiumUntil?.toISOString() || null, days },
    });
  }

  return {
    action,
    plan,
    seller,
    message:
      action === "deactivate"
        ? "Seller moved to the Free plan and active listings were limited to 5"
        : wasActive
          ? `Premium extended by ${days} days`
          : `Premium activated for ${days} days`,
  };
}
