import crypto from "node:crypto";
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
import { buyerOrderLink, notify } from "../notification/service.js";
import { httpError, isValidId } from "../../utils/helpers.js";
import { getClientBaseUrl, getStripe, getStripeCurrency } from "../../utils/stripe.js";
import { activatePremiumFromSession } from "../subscription/controller.js";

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

  const updatedOrder = await orderCollection().findOneAndUpdate(
    {
      _id: new ObjectId(orderId),
      paymentStatus: { $ne: "paid" },
      status: { $nin: ["cancelled", "refunded"] },
    },
    {
      $set: {
        paymentStatus: "paid",
        paymentMethod: "stripe",
        status: "confirmed",
        updatedAt: now,
      },
      $push: {
        timeline: {
          $each: [
            {
              status: "paid",
              note: "Payment verified securely by the server.",
              at: now,
            },
            {
              status: "confirmed",
              note: "Order automatically confirmed after payment. The seller will prepare it for shipment.",
              at: now,
            },
          ],
        },
      },
    }
  );

  const transactionId = session.payment_intent?.toString() || session.id;
  const gatewayResponse = sanitizeSession(session);
  const pending = await getPendingPayment(orderId);
  try {
    const alreadyRecorded = await paymentCollection().findOne({
      orderId: new ObjectId(orderId),
      status: "paid",
    });
    if (!alreadyRecorded) {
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
    }
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  await listingCollection().updateOne(
    { _id: order.listingId, status: { $in: ["approved", "active"] } },
    { $set: { status: "sold", updatedAt: now } }
  );

  if (updatedOrder) {
    const title = order.snapshot?.title || "your order";
    const buyerLink = await buyerOrderLink(order.buyerId, orderId);
    await notify(order.buyerId, {
      type: "payment_success",
      title: "Payment successful",
      message: `Your payment for "${title}" was confirmed. Your order is now confirmed and the seller will prepare it for shipment.`,
      link: buyerLink,
      meta: { orderId, transactionId },
    });
    await notify(order.sellerId, {
      type: "order_paid",
      title: "Order paid and confirmed",
      message: `Payment for "${title}" was confirmed and the order is confirmed. Please prepare it for shipment.`,
      link: "/dashboard/seller/sales",
      meta: { orderId, transactionId },
    });
  }

  return { paid: true };
}

/**
 * Refunds the Stripe payment intent for a paid order when Stripe is configured
 * and a payment intent exists. Returns a note when only the local ledger can be
 * updated (for example seeded demo payments or a missing Stripe key).
 */
export async function refundStripePayment(orderId) {
  if (!process.env.STRIPE_SECRET_KEY) {
    return { gatewayRefunded: false, note: "Stripe not configured; refund recorded locally" };
  }
  const payment = await paymentCollection().findOne({
    orderId: new ObjectId(orderId),
    status: "paid",
  });
  if (!payment) return { gatewayRefunded: false, note: "no paid transaction recorded" };

  const stripe = getStripe();
  let paymentIntent = payment.gatewayResponse?.paymentIntent || null;
  if (!paymentIntent && typeof payment.transactionId === "string" && payment.transactionId.startsWith("pi_")) {
    paymentIntent = payment.transactionId;
  }
  if (!paymentIntent && payment.gatewayResponse?.sessionId) {
    const session = await stripe.checkout.sessions.retrieve(payment.gatewayResponse.sessionId);
    if (session.payment_intent) {
      paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent.id;
    }
  }
  if (!paymentIntent) {
    return { gatewayRefunded: false, note: "no Stripe payment intent attached to this transaction" };
  }
  const refund = await stripe.refunds.create({
    payment_intent: paymentIntent,
    metadata: { orderId: String(orderId) },
  });
  return { gatewayRefunded: true, refundId: refund.id, paymentIntent };
}

export async function createCheckoutSession(req, res) {
  const orderId = req.body?.orderId;
  if (!isValidId(orderId)) throw httpError(400, "Invalid order ID");
  const stripe = getStripe();

  const order = await getOrderRaw(orderId);
  if (!order) throw httpError(404, "Order not found");
  if (String(order.buyerId) !== req.userId) throw httpError(403, "You can only pay for your own order");
  if (order.paymentStatus === "paid") throw httpError(409, "This order has already been paid");
  if (["cancelled", "refunded"].includes(order.status) || order.paymentStatus === "refunded") {
    throw httpError(400, "Payment cannot be started for this order");
  }
  if (order.paymentMethod === "cod") {
    throw httpError(400, "This order is set to Cash on Delivery and cannot be paid online");
  }
  if (order.status !== "pending") throw httpError(400, "This order is not awaiting payment");
  if (!order.shippingPhone) {
    throw httpError(400, "Add a mobile number to your shipping details before payment");
  }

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
  if (
    !listing ||
    !["approved", "active"].includes(listing.status) ||
    listing.isActive === false
  ) {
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
  const currency = getStripeCurrency();
  const clientURL = getClientBaseUrl();

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: buyer?.email || undefined,
    line_items: [
      {
        price_data: {
          currency,
          product_data: {
            name: `Bechedaw order: ${order.snapshot?.title || "Pre-owned item"}`,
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
    { $set: { stripeSessionId: session.id, paymentMethod: "stripe", updatedAt: now } }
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
  if (["cancelled", "refunded"].includes(order.status)) {
    return res.json({
      paid: false,
      paymentStatus: order.paymentStatus,
      message: `This order is ${order.status} and cannot be marked as paid`,
    });
  }
  if (session.payment_status === "paid") {
    await fulfillOrderPayment(session);
    const freshOrder = await getOrderRaw(orderId);
    return res.json({
      paid: freshOrder?.paymentStatus === "paid",
      order: freshOrder,
      message: freshOrder?.paymentStatus === "paid" ? "Payment confirmed" : "Payment could not be confirmed",
    });
  }
  const existing =
    (await paymentCollection().findOne(
      { orderId: new ObjectId(orderId), "gatewayResponse.sessionId": sessionId },
      { sort: { createdAt: -1 } }
    )) || (await getPaymentByOrder(orderId));
  res.json({
    paid: false,
    paymentStatus: existing?.status || "pending",
    message:
      existing?.status === "failed"
        ? "This payment attempt did not complete. You can retry payment from your order."
        : "Payment is not confirmed yet",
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
      if (session.payment_status === "paid") {
        if (session.metadata?.purpose === "seller_premium") {
          await activatePremiumFromSession(session);
        } else {
          await fulfillOrderPayment(session);
        }
      }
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
