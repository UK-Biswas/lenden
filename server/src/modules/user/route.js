import express from "express";
import {
  getMe,
  updateMe,
  toggleWishlistHandler,
  wishlist,
  buyerStats,
  adminListUsers,
  adminUserDetail,
  adminBanUser,
  adminPromoteUser,
} from "./controller.js";
import { verifyToken, requireRole } from "../../middleware/verifyToken.js";

export const usersRouter = express.Router();
usersRouter.get("/me", verifyToken, getMe);
usersRouter.patch("/me", verifyToken, updateMe);
usersRouter.get("/me/stats", verifyToken, buyerStats);
usersRouter.get("/wishlist", verifyToken, wishlist);
usersRouter.post("/wishlist/:listingId", verifyToken, toggleWishlistHandler);

export const adminUsersRouter = express.Router();
adminUsersRouter.get("/", verifyToken, requireRole("admin"), adminListUsers);
adminUsersRouter.get("/:id", verifyToken, requireRole("admin"), adminUserDetail);
adminUsersRouter.patch("/:id/ban", verifyToken, requireRole("admin"), adminBanUser);
adminUsersRouter.patch("/:id/promote", verifyToken, requireRole("admin"), adminPromoteUser);
