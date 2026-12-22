import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

export function sellerAppCollection() {
  return getDB().collection("sellerApplications");
}

export function getLatestApplication(userId) {
  return sellerAppCollection().findOne(
    { userId: new ObjectId(userId) },
    { sort: { createdAt: -1 } }
  );
}

export function createApplication(doc) {
  return sellerAppCollection().insertOne(doc);
}

export function getApplicationById(id) {
  return sellerAppCollection().findOne({ _id: new ObjectId(id) });
}

export function updateApplication(id, data) {
  return sellerAppCollection().updateOne({ _id: new ObjectId(id) }, { $set: data });
}

export async function listApplications(status) {
  const match = status && status !== "all" ? { status } : {};
  return sellerAppCollection()
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "userDoc" } },
      { $unwind: { path: "$userDoc", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          user: {
            _id: "$userDoc._id",
            name: "$userDoc.name",
            email: "$userDoc.email",
            role: "$userDoc.role",
            sellerStatus: "$userDoc.sellerStatus",
            profileImage: { $ifNull: ["$userDoc.profileImage", "$userDoc.image"] },
          },
        },
      },
      { $project: { userDoc: 0 } },
    ])
    .toArray();
}

export async function listSellers(status) {
  const match = { role: "seller" };
  if (status && status !== "all") match.sellerStatus = status;
  return getDB()
    .collection("users")
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "listings",
          let: { sid: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$sellerId", "$$sid"] } } },
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ],
          as: "listingStatus",
        },
      },
      {
        $lookup: {
          from: "orders",
          let: { sid: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$sellerId", "$$sid"] }, paymentStatus: "paid" } },
            { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: "$amount" } } },
          ],
          as: "salesStats",
        },
      },
      {
        $addFields: {
          totalListings: { $sum: "$listingStatus.count" },
          paidOrders: { $ifNull: [{ $arrayElemAt: ["$salesStats.count", 0] }, 0] },
          revenue: { $ifNull: [{ $arrayElemAt: ["$salesStats.revenue", 0] }, 0] },
        },
      },
      { $project: { listingStatus: 0, salesStats: 0, password: 0 } },
    ])
    .toArray();
}

export async function getSellerDetail(id) {
  const uid = new ObjectId(id);
  const db = getDB();
  const seller = await db.collection("users").findOne({ _id: uid, role: "seller" });
  if (!seller) return null;
  delete seller.password;
  const listings = await db
    .collection("listings")
    .find({ sellerId: uid })
    .sort({ createdAt: -1 })
    .toArray();
  const sales = await db
    .collection("orders")
    .aggregate([
      { $match: { sellerId: uid } },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "users",
          localField: "buyerId",
          foreignField: "_id",
          as: "buyerDoc",
        },
      },
      { $unwind: { path: "$buyerDoc", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          buyer: { _id: "$buyerDoc._id", name: "$buyerDoc.name", email: "$buyerDoc.email" },
        },
      },
      { $project: { buyerDoc: 0 } },
    ])
    .toArray();
  const paidSales = sales.filter((s) => s.paymentStatus === "paid");
  const revenue = paidSales.reduce((sum, s) => sum + (s.amount || 0), 0);
  return { seller, listings, sales, stats: { totalSales: sales.length, paidSales: paidSales.length, revenue } };
}
