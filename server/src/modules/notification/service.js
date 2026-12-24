import { ObjectId } from "mongodb";
import { insertNotification } from "./model.js";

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
