import {
  listNotificationsForUser,
  countUnreadNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "./model.js";
import { httpError, isValidId } from "../../utils/helpers.js";

export async function listNotifications(req, res) {
  res.json(await listNotificationsForUser(req.userId, req.query));
}

export async function unreadNotificationCount(req, res) {
  res.json({ count: await countUnreadNotifications(req.userId) });
}

export async function readNotification(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid notification ID");
  const result = await markNotificationRead(id, req.userId);
  if (!result.matchedCount) throw httpError(404, "Notification not found");
  res.json({ message: "Notification marked as read" });
}

export async function readAllNotifications(req, res) {
  const result = await markAllNotificationsRead(req.userId);
  res.json({ message: "All notifications marked as read", modified: result.modifiedCount || 0 });
}
