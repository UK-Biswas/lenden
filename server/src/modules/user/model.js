import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { escapeRegex, parsePage } from "../../utils/helpers.js";
import { sellerVisibilityStages } from "../listing/model.js";

export function userCollection() {
  return getDB().collection("users");
}

export function getPublicUserById(id) {
  return userCollection().findOne(
    { _id: new ObjectId(id) },
    { projection: { password: 0 } }
  );
}

export function updateUserById(id, updates) {
  return userCollection().updateOne(
    { _id: new ObjectId(id) },
    { $set: { ...updates, updatedAt: new Date() } }
  );
}

export async function toggleWishlist(userId, listingId) {
  const listingOid = new ObjectId(listingId);
  const [listing] = await getDB()
    .collection("listings")
    .aggregate([
      {
        $match: {
          _id: listingOid,
          status: { $in: ["approved", "active"] },
          isActive: { $ne: false },
        },
      },
      ...sellerVisibilityStages(),
      { $project: { _id: 1 } },
    ])
    .toArray();
  if (!listing) return null;
  const user = await userCollection().findOne({ _id: new ObjectId(userId) });
  const wishlist = (user.wishlist || []).map(String);
  const has = wishlist.includes(listingId);
  const update = has
    ? { $pull: { wishlist: listingId } }
    : { $addToSet: { wishlist: listingId } };
  await userCollection().updateOne({ _id: new ObjectId(userId) }, { ...update, $set: { updatedAt: new Date() } });
  return { added: !has };
}

export async function getWishlistListings(userId) {
  const user = await userCollection().findOne({ _id: new ObjectId(userId) });
  const ids = (user?.wishlist || [])
    .map((id) => (ObjectId.isValid(id) ? new ObjectId(id) : null))
    .filter(Boolean);
  if (!ids.length) return [];
  return getDB()
    .collection("listings")
    .aggregate([
      {
        $match: {
          _id: { $in: ids },
          status: { $in: ["approved", "active"] },
          isActive: { $ne: false },
        },
      },
      {
        $lookup: { from: "categories", localField: "categoryId", foreignField: "_id", as: "category" },
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $lookup: { from: "users", localField: "sellerId", foreignField: "_id", as: "sellerRaw" },
      },
      { $unwind: { path: "$sellerRaw", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          "sellerRaw.role": "seller",
          "sellerRaw.sellerStatus": "approved",
          "sellerRaw.isBanned": { $ne: true },
        },
      },
      {
        $addFields: {
          seller: {
            _id: "$sellerRaw._id",
            name: "$sellerRaw.name",
            businessName: "$sellerRaw.businessName",
            profileImage: "$sellerRaw.profileImage",
          },
          category: { _id: "$category._id", name: "$category.name" },
        },
      },
      { $project: { sellerRaw: 0 } },
      { $sort: { updatedAt: -1 } },
    ])
    .toArray();
}

export async function getBuyerStats(userId) {
  const uid = new ObjectId(userId);
  const db = getDB();
  const [orderStats] = await db
    .collection("orders")
    .aggregate([
      { $match: { buyerId: uid } },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                totalSpent: {
                  $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0] },
                },
              },
            },
            { $project: { _id: 0, totalOrders: 1, totalSpent: 1 } },
          ],
          statusCounts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          recentOrders: [{ $limit: 5 }, { $project: { snapshot: 1, amount: 1, status: 1, paymentStatus: 1, createdAt: 1 } }],
          monthlySpend: [
            { $match: { paymentStatus: "paid" } },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                total: { $sum: "$amount" },
              },
            },
            { $sort: { _id: 1 } },
            { $limit: 12 },
          ],
        },
      },
    ])
    .toArray();

  const reviews = await db
    .collection("reviews")
    .aggregate([
      { $match: { reviewerId: uid } },
      { $sort: { createdAt: -1 } },
      { $limit: 5 },
      {
        $lookup: { from: "users", localField: "sellerId", foreignField: "_id", as: "seller" },
      },
      { $unwind: { path: "$seller", preserveNullAndEmptyArrays: true } },
      { $project: { rating: 1, comment: 1, createdAt: 1, listingId: 1, "seller.name": 1, "seller.businessName": 1 } },
    ])
    .toArray();

  const user = await userCollection().findOne({ _id: uid }, { projection: { wishlist: 1 } });
  return {
    totalOrders: orderStats?.summary?.[0]?.totalOrders || 0,
    totalSpent: orderStats?.summary?.[0]?.totalSpent || 0,
    wishlistCount: user?.wishlist?.length || 0,
    statusCounts: orderStats?.statusCounts || [],
    recentOrders: orderStats?.recentOrders || [],
    monthlySpend: orderStats?.monthlySpend || [],
    recentReviews: reviews,
  };
}

export async function listAdminUsers(query = {}) {
  const { page, limit, skip } = parsePage(query, 10);
  const match = {};
  if (query.role && ["user", "seller", "admin"].includes(query.role)) match.role = query.role;
  if (query.q) {
    const regex = new RegExp(escapeRegex(String(query.q).trim()), "i");
    match.$or = [{ name: regex }, { email: regex }];
  }
  const [result] = await userCollection()
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "orders",
          let: { uid: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$buyerId", "$$uid"] } } },
            { $group: { _id: null, count: { $sum: 1 } } },
          ],
          as: "orderStats",
        },
      },
      {
        $addFields: {
          orderCount: { $ifNull: [{ $arrayElemAt: ["$orderStats.count", 0] }, 0] },
        },
      },
      {
        $project: {
          password: 0,
          orderStats: 0,
        },
      },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: limit }],
          meta: [{ $count: "total" }],
        },
      },
    ])
    .toArray();
  const total = result?.meta?.[0]?.total || 0;
  return {
    items: result?.items || [],
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAdminUserDetail(id) {
  const uid = new ObjectId(id);
  const [user] = await userCollection()
    .aggregate([
      { $match: { _id: uid } },
      { $lookup: { from: "orders", localField: "_id", foreignField: "buyerId", as: "orders" } },
      { $lookup: { from: "listings", localField: "_id", foreignField: "sellerId", as: "listings" } },
      { $project: { password: 0 } },
    ])
    .toArray();
  return user || null;
}
