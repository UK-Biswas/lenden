import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { parsePage } from "../../utils/helpers.js";

export function paymentCollection() {
  return getDB().collection("payments");
}

export function getPaymentByOrder(orderId) {
  return paymentCollection().findOne({ orderId: new ObjectId(orderId) });
}

export function getPendingPayment(orderId) {
  return paymentCollection().findOne(
    { orderId: new ObjectId(orderId), status: "pending" },
    { sort: { createdAt: -1 } }
  );
}

export function createPayment(doc) {
  return paymentCollection().insertOne(doc);
}

export function expirePendingPayment(orderId, note = "Checkout session expired") {
  return paymentCollection().updateMany(
    { orderId: new ObjectId(orderId), status: "pending" },
    { $set: { status: "failed", "gatewayResponse.note": note, updatedAt: new Date() } }
  );
}

export function markPaymentRefunded(orderId) {
  return paymentCollection().updateOne(
    { orderId: new ObjectId(orderId), status: "paid" },
    { $set: { status: "refunded", updatedAt: new Date() } }
  );
}

/**
 * Ensures a delivered Cash on Delivery order has a single paid ledger entry
 * with a unique transaction ID. Idempotent so repeated/raced transitions do
 * not create duplicate transactions.
 */
export async function recordCodPayment(orderId, amount) {
  const orderOid = new ObjectId(orderId);
  const existingPaid = await paymentCollection().findOne({
    orderId: orderOid,
    status: "paid",
  });
  if (existingPaid) return existingPaid;

  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    orderId: orderOid,
    transactionId: `COD-${Date.now()}-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
    amount: Number(amount),
    method: "cod",
    status: "paid",
    gatewayResponse: { note: "Cash on Delivery payment collected on delivery" },
    createdAt: now,
    updatedAt: now,
  };
  try {
    await paymentCollection().insertOne(doc);
    return doc;
  } catch (error) {
    if (error?.code === 11000) {
      return paymentCollection().findOne({ orderId: orderOid, status: "paid" });
    }
    throw error;
  }
}

function paymentJoinPipeline(match = {}) {
  return [
    {
      $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "order" },
    },
    { $unwind: { path: "$order", preserveNullAndEmptyArrays: true } },
    {
      $lookup: { from: "users", localField: "order.buyerId", foreignField: "_id", as: "buyerDoc" },
    },
    { $unwind: { path: "$buyerDoc", preserveNullAndEmptyArrays: true } },
    {
      $lookup: { from: "users", localField: "order.sellerId", foreignField: "_id", as: "sellerDoc" },
    },
    { $unwind: { path: "$sellerDoc", preserveNullAndEmptyArrays: true } },
    { $match: match },
    {
      $addFields: {
        order: {
          _id: "$order._id",
          status: "$order.status",
          paymentStatus: "$order.paymentStatus",
          amount: "$order.amount",
          snapshot: "$order.snapshot",
          createdAt: "$order.createdAt",
        },
        buyer: { _id: "$buyerDoc._id", name: "$buyerDoc.name", email: "$buyerDoc.email" },
        seller: { _id: "$sellerDoc._id", name: "$sellerDoc.name", businessName: "$sellerDoc.businessName" },
      },
    },
    { $project: { buyerDoc: 0, sellerDoc: 0 } },
    { $sort: { createdAt: -1 } },
  ];
}

export async function listBuyerPayments(buyerId) {
  return paymentCollection()
    .aggregate([
      {
        $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "ord" },
      },
      { $unwind: "$ord" },
      { $match: { "ord.buyerId": new ObjectId(buyerId) } },
      { $project: { ord: 0 } },
      ...paymentJoinPipeline(),
    ])
    .toArray();
}

export async function listSellerPayments(sellerId) {
  return paymentCollection()
    .aggregate([
      {
        $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "ord" },
      },
      { $unwind: "$ord" },
      { $match: { "ord.sellerId": new ObjectId(sellerId) } },
      { $project: { ord: 0 } },
      ...paymentJoinPipeline(),
    ])
    .toArray();
}

export async function listAdminPayments(query = {}) {
  const { page, limit, skip } = parsePage(query, 10);
  const match = {};
  if (query.status && query.status !== "all") match.status = query.status;
  const pipeline = paymentJoinPipeline(match);
  pipeline.push({
    $facet: {
      items: [{ $skip: skip }, { $limit: limit }],
      meta: [{ $count: "total" }],
      totals: [
        {
          $group: {
            _id: null,
            totalPaid: {
              $sum: { $cond: [{ $eq: ["$status", "paid"] }, "$amount", 0] },
            },
            totalRefunded: {
              $sum: { $cond: [{ $eq: ["$status", "refunded"] }, "$amount", 0] },
            },
            count: { $sum: 1 },
          },
        },
      ],
    },
  });
  const [result] = await paymentCollection().aggregate(pipeline).toArray();
  const total = result?.meta?.[0]?.total || 0;
  return {
    items: result?.items || [],
    totals: result?.totals?.[0] || { totalPaid: 0, totalRefunded: 0, count: 0 },
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}
