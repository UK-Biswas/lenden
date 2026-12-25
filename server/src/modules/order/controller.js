import { ObjectId } from "mongodb";
import {
  orderCollection,
  createOrder,
  getOrderRaw,
  getOrderDetailed,
  listOrdersForUser,
  getExistingPendingOrder,
  hasPaidOrderForListing,
  updateShippingDetails,
  transitionOrder,
  adminListOrders,
} from "./model.js";
import { listingCollection } from "../listing/model.js";
import { getDB } from "../../config/db.js";
import { notify } from "../notification/service.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

function validateAddress(value) {
  const address = cleanString(value, 500);
  if (address.length < 10) throw httpError(400, "Shipping address must be at least 10 characters");
  return address;
}

function validatePhone(value) {
  const phone = cleanString(value, 30);
  const digits = phone.replace(/\D/g, "");
  if (!/^[0-9+\-\s()]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
    throw httpError(400, "A valid mobile number is required");
  }
  return phone;
}

export async function createOrderHandler(req, res) {
  const listingId = req.body?.listingId;
  if (!isValidId(listingId)) throw httpError(400, "Invalid listing ID");
  const shippingAddress = validateAddress(req.body?.shippingAddress);
  const shippingPhone = validatePhone(req.body?.shippingPhone ?? req.body?.phone);

  const listing = await listingCollection().findOne({
    _id: new ObjectId(listingId),
    status: { $in: ["approved", "active"] },
  });
  if (!listing) throw httpError(404, "Listing is not available for purchase");
  if (String(listing.sellerId) === req.userId) throw httpError(400, "You cannot buy your own listing");
  const seller = await getDB().collection("users").findOne({ _id: listing.sellerId });
  if (
    !seller ||
    seller.role !== "seller" ||
    seller.sellerStatus !== "approved" ||
    seller.isBanned
  ) {
    throw httpError(404, "Listing is not available for purchase");
  }

  const paidOrder = await hasPaidOrderForListing(listingId);
  if (paidOrder) throw httpError(409, "This item has already been sold");

  const existingPending = await getExistingPendingOrder(req.userId, listingId);
  if (existingPending) {
    await updateShippingDetails(existingPending._id.toString(), { shippingAddress, shippingPhone });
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
    shippingPhone,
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
  await notify(listing.sellerId, {
    type: "order_placed",
    title: "New order placed",
    message: `A buyer placed an order request for "${listing.title}". You will be notified once payment is confirmed.`,
    link: "/dashboard/seller/sales",
    meta: { orderId: doc._id.toString(), listingId: listingId },
  });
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
  const shippingPhone = validatePhone(req.body?.shippingPhone ?? req.body?.phone ?? order.shippingPhone);
  await updateShippingDetails(id, { shippingAddress, shippingPhone });
  res.json({ message: "Shipping details updated", order: await getOrderDetailed(id) });
}

export async function updateOrderStatus(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  const target = req.body?.status;
  if (!["confirmed", "shipped", "delivered", "cancelled"].includes(target)) {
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
  if (target === "confirmed") {
    if (!isSeller && !isAdmin) throw httpError(403, "Only the seller can confirm an order");
    if (order.paymentStatus !== "paid") throw httpError(400, "Order must be paid before it can be confirmed");
    allowedFrom = ["pending"];
    note = "Seller confirmed the order";
  } else if (target === "shipped") {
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
  const title = order.snapshot?.title || "your order";
  if (target === "confirmed") {
    await notify(order.buyerId, {
      type: "order_confirmed",
      title: "Order confirmed",
      message: `The seller confirmed your order for "${title}". They will prepare it for shipping.`,
      link: `/dashboard/user/orders/${id}`,
      meta: { orderId: id },
    });
  } else if (target === "shipped") {
    await notify(order.buyerId, {
      type: "order_shipped",
      title: "Your order has shipped",
      message: `The seller marked "${title}" as shipped. Mark it as delivered once you receive it.`,
      link: `/dashboard/user/orders/${id}`,
      meta: { orderId: id },
    });
  } else if (target === "delivered") {
    if (isBuyer) {
      await notify(order.sellerId, {
        type: "order_delivered",
        title: "Order marked as delivered",
        message: `The buyer confirmed delivery for "${title}".`,
        link: "/dashboard/seller/sales",
        meta: { orderId: id },
      });
    } else {
      await notify(order.buyerId, {
        type: "order_delivered",
        title: "Order delivered",
        message: `The seller marked "${title}" as delivered. You can now leave a review.`,
        link: `/dashboard/user/orders/${id}`,
        meta: { orderId: id },
      });
      if (!isSeller) {
        await notify(order.sellerId, {
          type: "order_delivered",
          title: "Order marked as delivered",
          message: `Order "${title}" was marked as delivered.`,
          link: "/dashboard/seller/sales",
          meta: { orderId: id },
        });
      }
    }
  } else if (target === "cancelled") {
    await notify(order.sellerId, {
      type: "order_cancelled",
      title: "Order cancelled",
      message: `The unpaid order for "${title}" was cancelled.`,
      link: "/dashboard/seller/sales",
      meta: { orderId: id },
    });
  }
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

  const { refundStripePayment } = await import("../payment/controller.js");
  let refundInfo;
  try {
    refundInfo = await refundStripePayment(id);
  } catch (error) {
    console.error("Stripe refund failed:", error.message);
    throw httpError(502, error.message || "Stripe refund failed");
  }

  const now = new Date();
  const noteText = refundInfo.gatewayRefunded
    ? `Refund processed by admin (Stripe refund ${refundInfo.refundId})`
    : `Refund processed by admin${refundInfo.note ? ` (${refundInfo.note})` : ""}`;
  const updated = await orderCollection().findOneAndUpdate(
    { _id: new ObjectId(id), paymentStatus: "paid" },
    {
      $set: { status: "refunded", paymentStatus: "refunded", updatedAt: now },
      $push: { timeline: { status: "refunded", note: noteText, at: now } },
    }
  );
  if (!updated) throw httpError(409, "Order has already been refunded or updated");
  await (await import("../payment/model.js")).markPaymentRefunded(id);
  await listingCollection().updateOne(
    { _id: order.listingId, status: "sold" },
    { $set: { status: "approved", updatedAt: now } }
  );
  await notify(order.buyerId, {
    type: "order_refunded",
    title: "Order refunded",
    message: `Your order for "${order.snapshot?.title || "your purchase"}" was refunded by an administrator.`,
    link: `/dashboard/user/orders/${id}`,
    meta: { orderId: id, refundId: refundInfo.refundId || null },
  });
  await notify(order.sellerId, {
    type: "order_refunded",
    title: "Order refunded",
    message: `Order "${order.snapshot?.title || ""}" was refunded by an administrator.`,
    link: "/dashboard/seller/sales",
    meta: { orderId: id },
  });
  res.json({ message: "Order refunded", order: await getOrderDetailed(id), gatewayRefunded: refundInfo.gatewayRefunded });
}
