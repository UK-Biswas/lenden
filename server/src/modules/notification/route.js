import express from "express";
import {
  listNotifications,
  unreadNotificationCount,
  readNotification,
  readAllNotifications,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";

const router = express.Router();
router.use(verifyToken);
router.get("/", listNotifications);
router.get("/unread-count", unreadNotificationCount);
router.patch("/read-all", readAllNotifications);
router.patch("/:id/read", readNotification);

export default router;
