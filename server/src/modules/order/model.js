import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { escapeRegex, parsePage } from "../../utils/helpers.js";

export function orderCollection() {
  return getDB().collection("orders");
}

function joinStages() {
  return [
    {
      $lookup: {
        from: "users",
        let: { bid: "$buyerId" },
        pipeline: [
          { $match: { $expr: { $eq: ["$_id", "$$bid"] } } },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              phone: 1,
              address: 1,
              profileImage: { $ifNull: ["$profileImage", "$image"] },
            },
          },
        ],
        as: "buyerArr",
      },
    },
    { $unwind: { path: "$buyerArr", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        let: { sid: "$sellerId" },
        pipeline: [
          { $match: { $expr: { $eq: ["$_id", "$$sid"] } } },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              phone: 1,
              address: 1,
              businessName: 1,
              profileImage: { $ifNull: ["$profileImage", "$image"] },
            },
          },
        ],
        as: "sellerArr",
      },
    },
    { $unwind: { path: "$sellerArr", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "listings",
        localField: "listingId",
        foreignField: "_id",
        as: "listingDoc",
      },
    },
    { $unwind: { path: "$listingDoc", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        buyer: "$buyerArr",
        seller: "$sellerArr",
        listing: {
          $ifNull: [
            "$listingDoc",
            {
              _id: "$listingId",
              title: "$snapshot.title",
              images: "$snapshot.images",
              price: "$amount",
              condition: "$snapshot.condition",
              location: "$snapshot.location",
            },
          ],
        },
      },
    },
    { $project: { buyerArr: 0, sellerArr: 0, listingDoc: 0 } },
  ];
}

export async function createOrder(doc) {
  return orderCollection().insertOne(doc);
}

export async function getOrderRaw(id) {
  return orderCollection().findOne({ _id: new ObjectId(id) });
}

export async function getOrderDetailed(id) {
  const [order] = await orderCollection()
    .aggregate([{ $match: { _id: new ObjectId(id) } }, ...joinStages()])
    .toArray();
  return order || null;
}

export async function listOrdersForUser({ buyerId, sellerId }) {
  const match = buyerId ? { buyerId: new ObjectId(buyerId) } : { sellerId: new ObjectId(sellerId) };
  return orderCollection()
    .aggregate([{ $match: match }, { $sort: { createdAt: -1 } }, ...joinStages()])
    .toArray();
}

export async function getExistingPendingOrder(buyerId, listingId) {
  return orderCollection().findOne({
    buyerId: new ObjectId(buyerId),
    listingId: new ObjectId(listingId),
    status: "pending",
    paymentStatus: "unpaid",
  });
}

export async function hasPaidOrderForListing(listingId) {
  return orderCollection().findOne(
    {
      listingId: new ObjectId(listingId),
      paymentStatus: "paid",
      status: { $nin: ["cancelled", "refunded"] },
    },
    { projection: { _id: 1 } }
  );
}

export async function updateShippingDetails(id, { shippingAddress, shippingPhone }) {
  const updates = { updatedAt: new Date() };
  if (shippingAddress !== undefined) updates.shippingAddress = shippingAddress;
  if (shippingPhone !== undefined) updates.shippingPhone = shippingPhone;
  return orderCollection().updateOne({ _id: new ObjectId(id) }, { $set: updates });
}

export async function transitionOrder(id, allowedFrom, status, note, updateFields = {}) {
  const now = new Date();
  return orderCollection().findOneAndUpdate(
    { _id: new ObjectId(id), status: { $in: allowedFrom } },
    {
      $set: { ...updateFields, status, updatedAt: now },
      $push: { timeline: { status, note, at: now } },
    },
    { returnDocument: "after" }
  );
}

export async function markOrderCashOnDelivery(id, buyerId) {
  const now = new Date();
  return orderCollection().findOneAndUpdate(
    {
      _id: new ObjectId(id),
      buyerId: new ObjectId(buyerId),
      status: "pending",
      paymentStatus: "unpaid",
      paymentMethod: { $ne: "cod" },
    },
    {
      $set: { paymentMethod: "cod", updatedAt: now },
      $push: {
        timeline: {
          status: "pending",
          note: "Cash on Delivery selected. Pay when your order is delivered.",
          at: now,
        },
      },
    },
    { returnDocument: "after" }
  );
}

export async function adminListOrders(query = {}) {
  const { page, limit, skip } = parsePage(query, 10);
  const preMatch = {};
  if (query.status && query.status !== "all") preMatch.status = query.status;
  if (query.paymentStatus && query.paymentStatus !== "all") preMatch.paymentStatus = query.paymentStatus;
  if (query.from || query.to) {
    preMatch.createdAt = {};
    if (query.from) preMatch.createdAt.$gte = new Date(query.from);
    if (query.to) preMatch.createdAt.$lte = new Date(`${query.to}T23:59:59.999Z`);
  }
  if (query.q && /^[0-9a-fA-F]{24}$/.test(String(query.q).trim())) {
    preMatch._id = new ObjectId(String(query.q).trim());
  }

  const pipeline = [
    { $match: preMatch },
    { $sort: { createdAt: -1 } },
    ...joinStages(),
  ];
  if (query.q && !/^[0-9a-fA-F]{24}$/.test(String(query.q).trim())) {
    const regex = new RegExp(escapeRegex(String(query.q).trim()), "i");
    pipeline.push({
      $match: {
        $or: [
          { "buyer.name": regex },
          { "buyer.email": regex },
          { "seller.name": regex },
          { "seller.email": regex },
          { "snapshot.title": regex },
        ],
      },
    });
  }
  pipeline.push({
    $facet: {
      items: [{ $skip: skip }, { $limit: limit }],
      meta: [{ $count: "total" }],
    },
  });
  const [result] = await orderCollection().aggregate(pipeline).toArray();
  const total = result?.meta?.[0]?.total || 0;
  return { items: result?.items || [], total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}
