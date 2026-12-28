import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { parsePage } from "../../utils/helpers.js";
import { sellerVisibilityStages } from "../listing/model.js";

export function reviewCollection() {
  return getDB().collection("reviews");
}

function reviewJoinStages() {
  return [
    { $lookup: { from: "users", localField: "reviewerId", foreignField: "_id", as: "reviewerDoc" } },
    { $unwind: { path: "$reviewerDoc", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: "users", localField: "sellerId", foreignField: "_id", as: "sellerDoc" } },
    { $unwind: { path: "$sellerDoc", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "orderDoc" } },
    { $unwind: { path: "$orderDoc", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        reviewer: {
          _id: "$reviewerDoc._id",
          name: "$reviewerDoc.name",
          profileImage: { $ifNull: ["$reviewerDoc.profileImage", "$reviewerDoc.image"] },
        },
        seller: {
          _id: "$sellerDoc._id",
          name: "$sellerDoc.name",
          businessName: "$sellerDoc.businessName",
        },
        listingTitle: { $ifNull: ["$orderDoc.snapshot.title", ""] },
      },
    },
    { $project: { reviewerDoc: 0, sellerDoc: 0, orderDoc: 0 } },
  ];
}

export function createReviewInDB(doc) {
  return reviewCollection().insertOne(doc);
}

export function getReviewByOrder(orderId) {
  return reviewCollection().findOne({ orderId: new ObjectId(orderId) });
}

export async function listUserReviews(reviewerId) {
  return reviewCollection()
    .aggregate([
      { $match: { reviewerId: new ObjectId(reviewerId) } },
      { $sort: { createdAt: -1 } },
      ...reviewJoinStages(),
    ])
    .toArray();
}

export async function listSellerReviews(sellerId, limit = 20) {
  const sellerOid = new ObjectId(sellerId);
  const visibleSeller = await getDB().collection("users").findOne(
    {
      _id: sellerOid,
      role: "seller",
      sellerStatus: "approved",
      isBanned: { $ne: true },
    },
    { projection: { _id: 1 } }
  );
  if (!visibleSeller) return null;
  return reviewCollection()
    .aggregate([
      { $match: { sellerId: sellerOid } },
      { $sort: { createdAt: -1 } },
      { $limit: limit },
      ...reviewJoinStages(),
    ])
    .toArray();
}

export async function listPublicReviews(limit = 6) {
  return reviewCollection()
    .aggregate([
      { $match: { rating: { $gte: 4 }, comment: { $ne: "" } } },
      ...sellerVisibilityStages(),
      { $sort: { createdAt: -1 } },
      { $limit: limit },
      ...reviewJoinStages(),
    ])
    .toArray();
}

export async function listAdminReviews(query = {}) {
  const { page, limit, skip } = parsePage(query, 10);
  const match = {};
  if (query.rating) {
    const rating = Number(query.rating);
    if (Number.isFinite(rating)) match.rating = rating;
  }
  const pipeline = [
    { $match: match },
    { $sort: { createdAt: -1 } },
    ...reviewJoinStages(),
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limit }],
        meta: [{ $count: "total" }],
      },
    },
  ];
  const [result] = await reviewCollection().aggregate(pipeline).toArray();
  const total = result?.meta?.[0]?.total || 0;
  return { items: result?.items || [], total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

export function deleteReview(id) {
  return reviewCollection().deleteOne({ _id: new ObjectId(id) });
}
