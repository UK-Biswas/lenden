import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { parsePage } from "../../utils/helpers.js";

export function notificationCollection() {
  return getDB().collection("notifications");
}

export function insertNotification(doc) {
  return notificationCollection().insertOne(doc);
}

export async function listNotificationsForUser(userId, query = {}) {
  const { page, limit, skip } = parsePage(query, 10);
  const uid = new ObjectId(userId);
  const match = { userId: uid };
  if (query.unread === "true") match.read = false;
  const [result] = await notificationCollection()
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: limit }],
          meta: [{ $count: "total" }],
        },
      },
    ])
    .toArray();
  const total = result?.meta?.[0]?.total || 0;
  const unread = await notificationCollection().countDocuments({ userId: uid, read: false });
  return {
    items: result?.items || [],
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
    unread,
  };
}

export async function countUnreadNotifications(userId) {
  return notificationCollection().countDocuments({
    userId: new ObjectId(userId),
    read: false,
  });
}

export function markNotificationRead(id, userId) {
  return notificationCollection().updateOne(
    { _id: new ObjectId(id), userId: new ObjectId(userId) },
    { $set: { read: true, readAt: new Date() } }
  );
}

export function markAllNotificationsRead(userId) {
  return notificationCollection().updateMany(
    { userId: new ObjectId(userId), read: false },
    { $set: { read: true, readAt: new Date() } }
  );
}
