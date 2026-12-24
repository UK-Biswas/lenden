import express from "express";
import { chatHandler } from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";

const router = express.Router();
router.post("/", verifyToken, chatHandler);

export default router;
