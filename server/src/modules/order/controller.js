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
  markOrderCashOnDelivery,
  adminListOrders,
} from "./model.js";
import { listingCollection } from "../listing/model.js";
import {
  getPendingPayment,
  getPaymentByOrder,
  expirePendingPayment,
  recordCodPayment,
} from "../payment/model.js";
import { getDB } from "../../config/db.js";
import { getStripe } from "../../utils/stripe.js";
import { buyerOrderLink, notify } from "../notification/service.js";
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

async function applyCashOnDelivery(orderId, buyerId) {
  const existing = await getOrderRaw(orderId);
  if (!existing) throw httpError(404, "Order not found");
  if (String(existing.buyerId) !== String(buyerId)) {
    throw httpError(403, "You can only change the payment method for your own order");
  }
  if (existing.paymentMethod === "cod") {
    return { order: await getOrderDetailed(orderId), existing: true };
  }
  if (existing.paymentStatus === "paid") throw httpError(409, "This order has already been paid");
  if (
    ["cancelled", "refunded"].includes(existing.status) ||
    ["failed", "refunded"].includes(existing.paymentStatus)
  ) {
    throw httpError(400, "Cash on Delivery cannot be selected for a closed order");
  }
  if (existing.status !== "pending" || existing.paymentStatus !== "unpaid") {
    throw httpError(400, "Cash on Delivery can only be selected for pending unpaid orders");
  }
  const payment = await getPaymentByOrder(orderId);
  if (payment?.status === "paid") throw httpError(409, "This order has already been paid");

  const paidOrder = await hasPaidOrderForListing(existing.listingId.toString());
  if (paidOrder && String(paidOrder._id) !== String(orderId)) {
    throw httpError(409, "This item has already been sold");
  }
  const listing = await listingCollection().findOne({ _id: existing.listingId });
  if (
    !listing ||
    !["approved", "active"].includes(listing.status) ||
    listing.isActive === false
  ) {
    throw httpError(409, "This listing is no longer available");
  }

  const pendingPayment = await getPendingPayment(orderId);
  if (pendingPayment?.gatewayResponse?.sessionId) {
    try {
      const stripe = getStripe();
      const session = await stripe.checkout.sessions.retrieve(
        pendingPayment.gatewayResponse.sessionId
      );
      if (session.payment_status === "paid") {
        const { fulfillOrderPayment } = await import("../payment/controller.js");
        await fulfillOrderPayment(session);
        return { order: await getOrderDetailed(orderId), existing: false, paymentCompleted: true };
      }
      if (session.status === "open") {
        await stripe.checkout.sessions.expire(session.id).catch(() => null);
      }
    } catch {
      // If Stripe cannot be reached, the local pending session is expired below.
    }
  }

  const updated = await markOrderCashOnDelivery(orderId, buyerId);
  if (!updated) {
    const fresh = await getOrderRaw(orderId);
    if (fresh?.paymentMethod === "cod") {
      return { order: await getOrderDetailed(orderId), existing: true };
    }
    throw httpError(409, "Order was updated by another request. Please refresh and try again.");
  }
  await expirePendingPayment(orderId, "Cash on Delivery selected");
  await orderCollection().updateOne(
    { _id: new ObjectId(orderId), paymentMethod: "cod" },
    { $unset: { stripeSessionId: "" } }
  );
  const title = existing.snapshot?.title || "your item";
  await notify(existing.sellerId, {
    type: "order_placed",
    title: "New Cash on Delivery order",
    message: `The buyer placed a Cash on Delivery order for "${title}". Confirm the order and collect payment on delivery.`,
    link: "/dashboard/seller/sales",
    meta: { orderId: String(orderId), paymentMethod: "cod" },
  });
  return { order: await getOrderDetailed(orderId), existing: false };
}

export async function selectPaymentMethod(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid order ID");
  if (req.body?.paymentMethod !== "cod") {
    throw httpError(400, "Only Cash on Delivery can be selected here. Use online checkout for card payments.");
  }
  const result = await applyCashOnDelivery(id, req.userId);
  if (result.paymentCompleted) {
    return res.json({
      message: "Payment was already completed for this order",
      existing: true,
      order: result.order,
    });
  }
  res.json({
    message: result.existing
      ? "Cash on Delivery is already selected for this order"
      : "Cash on Delivery order placed",
    existing: result.existing,
    order: result.order,
  });
}

export async function createOrderHandler(req, res) {
  const listingId = req.body?.listingId;
  if (!isValidId(listingId)) throw httpError(400, "Invalid listing ID");
  const shippingAddress = validateAddress(req.body?.shippingAddress);
  const shippingPhone = validatePhone(req.body?.shippingPhone ?? req.body?.phone);
  const requestedMethod = req.body?.paymentMethod;
  if (
    requestedMethod !== undefined &&
    requestedMethod !== null &&
    requestedMethod !== "" &&
    !["cod", "online", "stripe"].includes(requestedMethod)
  ) {
    throw httpError(400, "Unsupported payment method");
  }
  const isCod = requestedMethod === "cod";

  const listing = await listingCollection().findOne({
    _id: new ObjectId(listingId),
    status: { $in: ["approved", "active"] },
    isActive: { $ne: false },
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
    if (isCod) {
      const result = await applyCashOnDelivery(existingPending._id.toString(), req.userId);
      return res.json({ order: result.order, existing: true });
    }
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
    ...(isCod ? { paymentMethod: "cod" } : {}),
    shippingAddress,
    shippingPhone,
    snapshot: {
      title: listing.title,
      images: listing.images,
      price: listing.price,
      condition: listing.condition,
      location: listing.location,
    },
    timeline: [
      {
        status: "pending",
        note: isCod
          ? "Order placed with Cash on Delivery. Pay when your order is delivered."
          : "Order placed. Complete payment to confirm.",
        at: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  await createOrder(doc);
  await notify(listing.sellerId, {
    type: "order_placed",
    title: isCod ? "New Cash on Delivery order" : "New order placed",
    message: isCod
      ? `The buyer placed a Cash on Delivery order for "${listing.title}". Confirm the order and collect payment on delivery.`
      : `A buyer placed an order request for "${listing.title}". You will be notified once payment is confirmed.`,
    link: "/dashboard/seller/sales",
    meta: { orderId: doc._id.toString(), listingId: listingId, ...(isCod ? { paymentMethod: "cod" } : {}) },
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
  const isCod = order.paymentMethod === "cod";
  const paymentSettled = order.paymentStatus === "paid" || isCod;

  let allowedFrom = [];
  let note = "";
  let extraFields = {};
  if (target === "confirmed") {
    if (!isSeller && !isAdmin) throw httpError(403, "Only the seller can confirm an order");
    if (!paymentSettled) throw httpError(400, "Order must be paid or Cash on Delivery before it can be confirmed");
    allowedFrom = ["pending"];
    note = isCod
      ? "Seller confirmed the Cash on Delivery order; payment will be collected on delivery"
      : "Seller confirmed the order";
  } else if (target === "shipped") {
    if (!isSeller && !isAdmin) throw httpError(403, "Only the seller can mark an order as shipped");
    if (!paymentSettled) throw httpError(400, "Order must be paid or Cash on Delivery before shipping");
    allowedFrom = ["confirmed"];
    note = "Seller has shipped the item";
  } else if (target === "delivered") {
    if (!isBuyer && !isSeller && !isAdmin) throw httpError(403, "Not allowed");
    allowedFrom = ["shipped"];
    note = isBuyer ? "Buyer confirmed delivery" : "Seller marked the order delivered";
    if (isCod && order.paymentStatus !== "paid") {
      extraFields = { paymentStatus: "paid" };
      note = `${note}. Cash on Delivery payment collected`;
    }
  } else if (target === "cancelled") {
    if (!isBuyer && !isAdmin) throw httpError(403, "Only the buyer or admin can cancel an unpaid order");
    if (order.paymentStatus === "paid") throw httpError(400, "Paid orders must be refunded by an admin");
    allowedFrom = ["pending"];
    note = "Order cancelled";
  }

  const updated = await transitionOrder(id, allowedFrom, target, note, extraFields);
  if (!updated) throw httpError(400, `Cannot change order from ${order.status} to ${target}`);
  if (isCod && (target === "confirmed" || target === "delivered")) {
    // A confirmed COD order reserves the item, and a delivered COD order is
    // paid in full. Both must leave the listing unavailable to other buyers.
    await listingCollection().updateOne(
      { _id: order.listingId, status: { $in: ["approved", "active"] } },
      { $set: { status: "sold", updatedAt: new Date() } }
    );
  }
  if (isCod && target === "delivered") {
    await recordCodPayment(order._id, order.amount);
  }
  const title = order.snapshot?.title || "your order";
  const buyerLink = await buyerOrderLink(order.buyerId, id);
  if (target === "confirmed") {
    await notify(order.buyerId, {
      type: "order_confirmed",
      title: "Order confirmed",
      message: `The seller confirmed your order for "${title}". They will prepare it for shipping.`,
      link: buyerLink,
      meta: { orderId: id },
    });
  } else if (target === "shipped") {
    await notify(order.buyerId, {
      type: "order_shipped",
      title: "Your order has shipped",
      message: `The seller marked "${title}" as shipped. Mark it as delivered once you receive it.`,
      link: buyerLink,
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
        link: buyerLink,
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
    {
      $set: { status: "approved", isActive: true, updatedAt: now },
      $unset: { deactivatedAt: "", deactivatedReason: "" },
    }
  );
  // A refunded listing becomes live again; keep the seller's free-plan active
  // listing limit enforced after the relist.
  const { reconcileSellerActiveListings } = await import("../subscription/model.js");
  await reconcileSellerActiveListings(order.sellerId);
  await notify(order.buyerId, {
    type: "order_refunded",
    title: "Order refunded",
    message: `Your order for "${order.snapshot?.title || "your purchase"}" was refunded by an administrator.`,
    link: await buyerOrderLink(order.buyerId, id),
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
