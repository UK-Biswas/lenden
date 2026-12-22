import express from "express";
import {
  createReview,
  myReviews,
  sellerReviews,
  publicReviews,
  adminReviews,
  adminDeleteReview,
} from "./controller.js";
import { verifyToken, requireRole } from "../../middleware/verifyToken.js";

export const reviewsRouter = express.Router();
reviewsRouter.get("/", publicReviews);
reviewsRouter.post("/", verifyToken, createReview);
reviewsRouter.get("/me", verifyToken, myReviews);
reviewsRouter.get("/seller/:sellerId", sellerReviews);

export const adminReviewsRouter = express.Router();
adminReviewsRouter.get("/", verifyToken, requireRole("admin"), adminReviews);
adminReviewsRouter.delete("/:id", verifyToken, requireRole("admin"), adminDeleteReview);
