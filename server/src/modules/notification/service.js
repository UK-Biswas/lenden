import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { insertNotification } from "./model.js";

/**
 * Returns the order detail route for the buyer's dashboard role. Sellers can
 * buy from other sellers, and their purchase pages live under the seller
 * dashboard instead of the buyer-only dashboard.
 */
export async function buyerOrderLink(userId, orderId) {
  try {
    if (!userId || !orderId) return "";
    const user = await getDB()
      .collection("users")
      .findOne({ _id: new ObjectId(String(userId)) }, { projection: { role: 1 } });
    if (user?.role === "seller") return `/dashboard/seller/purchases/${orderId}`;
    if (user?.role === "admin") return "/dashboard/admin/orders";
  } catch {
    // Fall back to the buyer route if the role lookup fails.
  }
  return `/dashboard/user/orders/${orderId}`;
}

/**
 * Creates an in-app notification for a user. Notification failures are logged
 * but never break the primary business operation (orders, moderation, payouts).
 */
export async function notify(userId, { type, title, message, link = "", meta = {} }) {
  try {
    if (!userId || !title) return;
    await insertNotification({
      _id: new ObjectId(),
      userId: new ObjectId(String(userId)),
      type: type || "general",
      title,
      message: message || "",
      link,
      meta,
      read: false,
      createdAt: new Date(),
    });
  } catch (error) {
    console.error("Notification could not be saved:", error.message);
  }
}
