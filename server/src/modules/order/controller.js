import { ObjectId } from "mongodb";
import {
  orderCollection,
  createOrder,
  getOrderRaw,
  getOrderDetailed,
  listOrdersForUser,
  getExistingPendingOrder,
  hasPaidOrderForListing,
  updateShippingAddress,
  transitionOrder,
  adminListOrders,
} from "./model.js";
import { listingCollection } from "../listing/model.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

function validateAddress(value) {
  const address = cleanString(value, 500);
  if (address.length < 10) throw httpError(400, "Shipping address must be at least 10 characters");
  return address;
}

export async function createOrderHandler(req, res) {
  const listingId = req.body?.listingId;
  if (!isValidId(listingId)) throw httpError(400, "Invalid listing ID");
  const shippingAddress = validateAddress(req.body?.shippingAddress);

  const listing = await listingCollection().findOne({
    _id: new ObjectId(listingId),
    status: { $in: ["approved", "active"] },
  });
  if (!listing) throw httpError(404, "Listing is not available for purchase");
  if (String(listing.sellerId) === req.userId) throw httpError(400, "You cannot buy your own listing");

  const paidOrder = await hasPaidOrderForListing(listingId);
  if (paidOrder) throw httpError(409, "This item has already been sold");

  const existingPending = await getExistingPendingOrder(req.userId, listingId);
  if (existingPending) {
    await updateShippingAddress(existingPending._id.toString(), shippingAddress);
    return res.json({ order: await getOrderDetailed(existingPending._id.toString()), existing: true });
  }

  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    buyerId: new ObjectId(req.userId),
    sellerId: listing.sellerId,
    listingId: listing._id,
    amount: listing.price,
    status: "pending",
    paymentStatus: "unpaid",
    shippingAddress,
    snapshot: {
      title: listing.title,
      images: listing.images,
      price: listing.price,
      condition: listing.condition,
      location: listing.location,
    },
    timeline: [{ status: "pending", note: "Order placed. Complete payment to confirm.", at: now }],
    createdAt: now,
    updatedAt: now,
  };
  await createOrder(doc);
  res.status(201).json({ order: await getOrderDetailed(doc._id.toString()) });
}

export async function myOrders(req, res) {
  const orders = await listOrdersForUser({ buyerId: req.userId });
  res.json({ items: orders });
}

export async function sellerOrders(req, res) {
  const orders = await listOrdersForUser({ sellerId: req.userId });
  res.json({ items: orders });
}

export async function orderDetails(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  const order = await getOrderDetailed(id);
  if (!order) throw httpError(404, "Order not found");
  const uid = req.userId;
  const isBuyer = String(order.buyerId) === uid;
  const isSeller = String(order.sellerId) === uid;
  if (!isBuyer && !isSeller && req.user.role !== "admin") {
    throw httpError(403, "You do not have access to this order");
  }
  res.json({ order });
}

export async function updateShipping(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  const order = await getOrderRaw(id);
  if (!order) throw httpError(404, "Order not found");
  if (String(order.buyerId) !== req.userId) throw httpError(403, "Only the buyer can update shipping details");
  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    throw httpError(400, "Shipping details can only be changed before payment");
  }
  const shippingAddress = validateAddress(req.body?.shippingAddress);
  await updateShippingAddress(id, shippingAddress);
  res.json({ message: "Shipping address updated", order: await getOrderDetailed(id) });
}

export async function updateOrderStatus(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  const target = req.body?.status;
  if (!["shipped", "delivered", "cancelled"].includes(target)) {
    throw httpError(400, "Invalid order status");
  }
  const order = await getOrderRaw(id);
  if (!order) throw httpError(404, "Order not found");

  const isBuyer = String(order.buyerId) === req.userId;
  const isSeller = String(order.sellerId) === req.userId;
  const isAdmin = req.user.role === "admin";
  if (!isBuyer && !isSeller && !isAdmin) throw httpError(403, "Not allowed to update this order");

  let allowedFrom = [];
  let note = "";
  if (target === "shipped") {
    if (!isSeller && !isAdmin) throw httpError(403, "Only the seller can mark an order as shipped");
    if (order.paymentStatus !== "paid") throw httpError(400, "Order must be paid before shipping");
    allowedFrom = ["confirmed"];
    note = "Seller has shipped the item";
  } else if (target === "delivered") {
    if (!isBuyer && !isSeller && !isAdmin) throw httpError(403, "Not allowed");
    allowedFrom = ["shipped"];
    note = isBuyer ? "Buyer confirmed delivery" : "Seller marked the order delivered";
  } else if (target === "cancelled") {
    if (!isBuyer && !isAdmin) throw httpError(403, "Only the buyer or admin can cancel an unpaid order");
    if (order.paymentStatus === "paid") throw httpError(400, "Paid orders must be refunded by an admin");
    allowedFrom = ["pending"];
    note = "Order cancelled";
  }

  const updated = await transitionOrder(id, allowedFrom, target, note);
  if (!updated) throw httpError(400, `Cannot change order from ${order.status} to ${target}`);
  res.json({ message: `Order marked as ${target}`, order: await getOrderDetailed(id) });
}

export async function adminOrders(req, res) {
  res.json(await adminListOrders(req.query));
}

export async function adminOrderDetail(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  const order = await getOrderDetailed(id);
  if (!order) throw httpError(404, "Order not found");
  res.json({ order });
}

export async function adminRefundOrder(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  const order = await getOrderRaw(id);
  if (!order) throw httpError(404, "Order not found");
  if (order.paymentStatus !== "paid") throw httpError(400, "Only paid orders can be refunded");

  const now = new Date();
  await orderCollection().updateOne(
    { _id: new ObjectId(id), paymentStatus: "paid" },
    {
      $set: { status: "refunded", paymentStatus: "refunded", updatedAt: now },
      $push: { timeline: { status: "refunded", note: "Refund processed by admin", at: now } },
    }
  );
  await (await import("../payment/model.js")).markPaymentRefunded(id);
  await listingCollection().updateOne(
    { _id: order.listingId, status: "sold" },
    { $set: { status: "approved", updatedAt: now } }
  );
  res.json({ message: "Order refunded", order: await getOrderDetailed(id) });
}
