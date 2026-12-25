import express from "express";
import { verifyToken, requireApprovedSeller } from "../../middleware/verifyToken.js";
import {
  createSubscriptionCheckoutSession,
  getSubscriptionStatus,
  verifySubscriptionSession,
} from "./controller.js";

const router = express.Router();
router.get("/", verifyToken, requireApprovedSeller, getSubscriptionStatus);
router.post("/checkout", verifyToken, requireApprovedSeller, createSubscriptionCheckoutSession);
router.post("/verify", verifyToken, requireApprovedSeller, verifySubscriptionSession);

export default router;
