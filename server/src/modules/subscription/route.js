import express from "express";
import { verifyToken, requireRole, requireApprovedSeller } from "../../middleware/verifyToken.js";
import {
  adminGetSubscriptions,
  adminSetSellerSubscription,
  adminUpdatePremiumPlan,
  createSubscriptionCheckoutSession,
  getSubscriptionStatus,
  verifySubscriptionSession,
} from "./controller.js";

const router = express.Router();
router.get("/", verifyToken, requireApprovedSeller, getSubscriptionStatus);
router.post("/checkout", verifyToken, requireApprovedSeller, createSubscriptionCheckoutSession);
router.post("/verify", verifyToken, requireApprovedSeller, verifySubscriptionSession);

export const adminSubscriptionRoutes = express.Router();
adminSubscriptionRoutes.get("/", verifyToken, requireRole("admin"), adminGetSubscriptions);
adminSubscriptionRoutes.patch("/plan", verifyToken, requireRole("admin"), adminUpdatePremiumPlan);
adminSubscriptionRoutes.patch(
  "/sellers/:id",
  verifyToken,
  requireRole("admin"),
  adminSetSellerSubscription
);

export default router;
