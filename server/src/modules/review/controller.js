import { ObjectId } from "mongodb";
import {
  createReviewInDB,
  getReviewByOrder,
  listUserReviews,
  listSellerReviews,
  listPublicReviews,
  listAdminReviews,
  deleteReview,
  reviewCollection,
} from "./model.js";
import { getOrderRaw } from "../order/model.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

export async function createReview(req, res) {
  const { orderId } = req.body || {};
  if (!isValidId(orderId)) throw httpError(400, "Invalid order ID");
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw httpError(400, "Rating must be an integer between 1 and 5");
  }
  const comment = cleanString(req.body?.comment, 1000);
  if (comment.length < 2) throw httpError(400, "Review comment is required");

  const order = await getOrderRaw(orderId);
  if (!order) throw httpError(404, "Order not found");
  if (String(order.buyerId) !== req.userId) throw httpError(403, "You can only review your own orders");
  if (order.status !== "delivered") throw httpError(400, "Only delivered orders can be reviewed");

  const existing = await getReviewByOrder(orderId);
  if (existing) throw httpError(409, "You have already reviewed this order");

  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    orderId: new ObjectId(orderId),
    reviewerId: new ObjectId(req.userId),
    sellerId: order.sellerId,
    listingId: order.listingId,
    rating,
    comment,
    createdAt: now,
  };
  try {
    await createReviewInDB(doc);
  } catch (error) {
    if (error?.code === 11000) throw httpError(409, "You have already reviewed this order");
    throw error;
  }
  res.status(201).json({ message: "Review submitted successfully", review: { ...doc, _id: doc._id.toString() } });
}

export async function myReviews(req, res) {
  res.json({ items: await listUserReviews(req.userId) });
}

export async function sellerReviews(req, res) {
  const { sellerId } = req.params;
  if (!isValidId(sellerId)) throw httpError(400, "Invalid seller ID");
  const items = await listSellerReviews(sellerId);
  if (!items) throw httpError(404, "Seller not found");
  const rating =
    items.length > 0 ? items.reduce((sum, r) => sum + r.rating, 0) / items.length : 0;
  res.json({ items, rating, count: items.length });
}

export async function publicReviews(req, res) {
  const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));
  res.json({ items: await listPublicReviews(limit) });
}

export async function adminReviews(req, res) {
  res.json(await listAdminReviews(req.query));
}

export async function adminDeleteReview(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid review ID");
  const existing = await reviewCollection().findOne({ _id: new ObjectId(id) });
  if (!existing) throw httpError(404, "Review not found");
  await deleteReview(id);
  res.json({ message: "Review removed successfully" });
}
