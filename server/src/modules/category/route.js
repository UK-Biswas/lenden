import express from "express";
import {
  getCategories,
  getAllCategoriesAdmin,
  createCategoryHandler,
  updateCategoryHandler,
  deleteCategoryHandler,
} from "./controller.js";
import { verifyToken, requireRole } from "../../middleware/verifyToken.js";

const router = express.Router();

router.get("/", getCategories);
router.get("/all", verifyToken, requireRole("admin"), getAllCategoriesAdmin);
router.post("/", verifyToken, requireRole("admin"), createCategoryHandler);
router.put("/:id", verifyToken, requireRole("admin"), updateCategoryHandler);
router.delete("/:id", verifyToken, requireRole("admin"), deleteCategoryHandler);

export default router;
