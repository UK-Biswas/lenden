import express from "express";
import { adminStats, sellerStats } from "./controller.js";
import { verifyToken, requireRole, requireApprovedSeller } from "../../middleware/verifyToken.js";

const router = express.Router();
router.get("/admin", verifyToken, requireRole("admin"), adminStats);
router.get("/seller", verifyToken, requireApprovedSeller, sellerStats);

export default router;
