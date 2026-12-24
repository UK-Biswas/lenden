import express from "express";
import {
  submitApplication,
  myApplication,
  adminListSellers,
  adminSellerDetail,
  adminReviewApplication,
  adminApproveRegisteredSeller,
  adminSuspendSeller,
} from "./controller.js";
import { verifyToken, requireRole } from "../../middleware/verifyToken.js";

export const sellerApplicationsRouter = express.Router();
sellerApplicationsRouter.post("/", verifyToken, submitApplication);
sellerApplicationsRouter.get("/me", verifyToken, myApplication);

export const adminSellersRouter = express.Router();
adminSellersRouter.get("/", verifyToken, requireRole("admin"), adminListSellers);
adminSellersRouter.get("/:id", verifyToken, requireRole("admin"), adminSellerDetail);
adminSellersRouter.patch("/applications/:id", verifyToken, requireRole("admin"), adminReviewApplication);
adminSellersRouter.patch("/:id/suspend", verifyToken, requireRole("admin"), adminSuspendSeller);
adminSellersRouter.patch("/:id/decision", verifyToken, requireRole("admin"), adminApproveRegisteredSeller);
