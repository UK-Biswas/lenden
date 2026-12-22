import express from "express";
import {
  createCheckoutSession,
  verifyCheckoutSession,
  buyerPayments,
  sellerPayments,
  adminPayments,
} from "./controller.js";
import { verifyToken, requireRole, requireApprovedSeller } from "../../middleware/verifyToken.js";

export const paymentsRouter = express.Router();
paymentsRouter.post("/checkout", verifyToken, createCheckoutSession);
paymentsRouter.post("/verify", verifyToken, verifyCheckoutSession);
paymentsRouter.get("/mine", verifyToken, buyerPayments);

export const sellerPaymentsRouter = express.Router();
sellerPaymentsRouter.get("/", verifyToken, requireApprovedSeller, sellerPayments);

export const adminPaymentsRouter = express.Router();
adminPaymentsRouter.get("/", verifyToken, requireRole("admin"), adminPayments);
