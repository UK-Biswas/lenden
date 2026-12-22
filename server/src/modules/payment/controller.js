import crypto from "node:crypto";
import Stripe from "stripe";
import { ObjectId } from "mongodb";
import {
  paymentCollection,
  getPaymentByOrder,
  getPendingPayment,
  createPayment,
  expirePendingPayment,
  listBuyerPayments,
  listSellerPayments,
  listAdminPayments,
} from "./model.js";
import { getOrderRaw, hasPaidOrderForListing, orderCollection } from "../order/model.js";
import { listingCollection } from "../listing/model.js";
import { getDB } from "../../config/db.js";
import { httpError, isValidId } from "../../utils/helpers.js";

let stripeClient;

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw httpError(503, "Stripe is not configured. Add STRIPE_SECRET_KEY to the server environment.");
  if (!stripeClient) stripeClient = new Stripe(key);
  return stripeClient;
}

function makeTransactionId() {
  return `TXN-${Date.now()}-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
}

function sanitizeSession(session) {
  return {
    id: session.id,
    paymentIntent: session.payment_intent || null,
    paymentStatus: session.payment_status,
    status: session.status,
    amountTotal: session.amount_total,
    currency: session.currency,
    metadata: session.metadata || {},
  };
}

export async function fulfillOrderPayment(session) {
  const orderId = session?.metadata?.orderId;
  if (!isValidId(orderId)) throw httpError(400, "Invalid payment metadata");
  const order = await getOrderRaw(orderId);
  if (!order) throw httpError(404, "Order not found");
  if (["cancelled", "refunded"].includes(order.status)) {
    return { skipped: true, reason: "Order is cancelled or refunded" };
  }

  const now = new Date();
  const existingPaidPayment = await paymentCollection().findOne({
    orderId: new ObjectId(orderId),
    status: "paid",
  });
  if (order.paymentStatus === "paid" && existingPaidPayment) {
    return { alreadyProcessed: true };
  }

  await orderCollection().findOneAndUpdate(
    {
      _id: new ObjectId(orderId),
      paymentStatus: { $ne: "paid" },
      status: { $nin: ["cancelled", "refunded"] },
    },
    {
      $set: { paymentStatus: "paid", status: "confirmed", updatedAt: now },
      $push: {
        timeline: {
          status: "confirmed",
          note: "Payment verified by backend",
          at: now,
        },
      },
    }
  );

  const transactionId = session.payment_intent?.toString() || session.id;
  const gatewayResponse = sanitizeSession(session);
  const pending = await getPendingPayment(orderId);
  try {
    if (pending && pending.status !== "paid") {
      await paymentCollection().updateOne(
        { _id: pending._id, status: "pending" },
        { $set: { status: "paid", transactionId, gatewayResponse, updatedAt: now } }
      );
    } else if (!existingPaidPayment) {
      await createPayment({
        _id: new ObjectId(),
        orderId: new ObjectId(orderId),
        transactionId,
        amount: order.amount,
        method: "stripe",
        status: "paid",
        gatewayResponse,
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  await listingCollection().updateOne(
    { _id: order.listingId, status: { $in: ["approved", "active"] } },
    { $set: { status: "sold", updatedAt: now } }
  );

  return { paid: true };
}

export async function createCheckoutSession(req, res) {
  const orderId = req.body?.orderId;
  if (!isValidId(orderId)) throw httpError(400, "Invalid order ID");
  const stripe = getStripe();

  const order = await getOrderRaw(orderId);
  if (!order) throw httpError(404, "Order not found");
  if (String(order.buyerId) !== req.userId) throw httpError(403, "You can only pay for your own order");
  if (order.paymentStatus === "paid") throw httpError(409, "This order has already been paid");
  if (["cancelled", "refunded"].includes(order.status) || ["refunded", "failed"].includes(order.paymentStatus)) {
    throw httpError(400, "Payment cannot be started for this order");
  }
  if (order.status !== "pending") throw httpError(400, "This order is not awaiting payment");

  const paidPayment = await paymentCollection().findOne({
    orderId: new ObjectId(orderId),
    status: "paid",
  });
  if (paidPayment) throw httpError(409, "This order has already been paid");

  const paidOrder = await hasPaidOrderForListing(order.listingId.toString());
  if (paidOrder && String(paidOrder._id) !== orderId) {
    throw httpError(409, "This item has already been sold");
  }
  const listing = await listingCollection().findOne({ _id: order.listingId });
  if (!listing || !["approved", "active"].includes(listing.status)) {
    throw httpError(409, "This listing is no longer available");
  }

  const existingPending = await getPendingPayment(orderId);
  if (existingPending?.gatewayResponse?.sessionId) {
    try {
      const existingSession = await stripe.checkout.sessions.retrieve(existingPending.gatewayResponse.sessionId);
      if (existingSession.status === "open" && existingSession.url) {
        return res.json({ url: existingSession.url, sessionId: existingSession.id });
      }
      if (existingSession.status === "complete" && existingSession.payment_status === "paid") {
        await fulfillOrderPayment(existingSession);
        return res.json({ paid: true, message: "Payment already completed" });
      }
    } catch {
      // Existing session cannot be retrieved; continue with a fresh session.
    }
    await expirePendingPayment(orderId, "Replaced by a newer checkout session");
  }

  const buyer = await getDB().collection("users").findOne({ _id: new ObjectId(req.userId) });
  const amount = Number(order.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw httpError(400, "Invalid order amount");
  const currency = (process.env.STRIPE_CURRENCY || "bdt").toLowerCase();
  const clientURL = (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/+$/, "");

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: buyer?.email || undefined,
    line_items: [
      {
        price_data: {
          currency,
          product_data: {
            name: `Lenden order: ${order.snapshot?.title || "Pre-owned item"}`,
            description: `Order ${orderId}`,
          },
          unit_amount: Math.round(amount * 100),
        },
        quantity: 1,
      },
    ],
    metadata: {
      orderId,
      buyerId: String(order.buyerId),
      sellerId: String(order.sellerId),
      listingId: String(order.listingId),
    },
    success_url: `${clientURL}/payment/success?orderId=${orderId}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientURL}/payment/cancel?orderId=${orderId}`,
  });

  const now = new Date();
  await createPayment({
    _id: new ObjectId(),
    orderId: new ObjectId(orderId),
    transactionId: makeTransactionId(),
    amount,
    method: "stripe",
    status: "pending",
    gatewayResponse: { sessionId: session.id },
    createdAt: now,
    updatedAt: now,
  });
  await orderCollection().updateOne(
    { _id: new ObjectId(orderId) },
    { $set: { stripeSessionId: session.id, updatedAt: now } }
  );

  res.json({ url: session.url, sessionId: session.id });
}

export async function verifyCheckoutSession(req, res) {
  const { orderId, sessionId } = req.body || {};
  if (!isValidId(orderId) || typeof sessionId !== "string" || !sessionId) {
    throw httpError(400, "orderId and sessionId are required");
  }
  const stripe = getStripe();
  const order = await getOrderRaw(orderId);
  if (!order) throw httpError(404, "Order not found");
  if (String(order.buyerId) !== req.userId) throw httpError(403, "Not your order");

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.metadata?.orderId !== orderId) throw httpError(400, "Payment session does not match this order");
  if (session.payment_status === "paid") {
    await fulfillOrderPayment(session);
    return res.json({ paid: true, order: await getOrderRaw(orderId) });
  }
  const existing = await getPaymentByOrder(orderId);
  res.json({
    paid: false,
    paymentStatus: existing?.status || "pending",
    message: "Payment is not confirmed yet",
  });
}

export async function stripeWebhook(req, res) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw httpError(503, "Stripe webhook secret is not configured");
  const signature = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, secret);
  } catch (error) {
    return res.status(400).json({ message: `Webhook signature verification failed: ${error.message}` });
  }

  try {
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) {
      const session = event.data.object;
      if (session.payment_status === "paid") await fulfillOrderPayment(session);
    } else if (["checkout.session.expired", "checkout.session.async_payment_failed"].includes(event.type)) {
      const session = event.data.object;
      if (session.metadata?.orderId) {
        await expirePendingPayment(session.metadata.orderId, `Stripe event: ${event.type}`);
        await orderCollection().updateOne(
          { _id: new ObjectId(session.metadata.orderId), paymentStatus: "unpaid" },
          { $set: { paymentStatus: "failed", updatedAt: new Date() } }
        );
      }
    }
    res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handling failed:", error.message);
    res.status(500).json({ message: "Webhook processing failed" });
  }
}

export async function buyerPayments(req, res) {
  res.json({ items: await listBuyerPayments(req.userId) });
}

export async function sellerPayments(req, res) {
  res.json({ items: await listSellerPayments(req.userId) });
}

export async function adminPayments(req, res) {
  res.json(await listAdminPayments(req.query));
}
