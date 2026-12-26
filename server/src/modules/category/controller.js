import { ObjectId } from "mongodb";
import {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  countListingsInCategory,
  categoryCollection,
} from "./model.js";
import { reconcileExpiredPremiumSellers } from "../subscription/model.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

export async function getCategories(req, res) {
  await reconcileExpiredPremiumSellers();
  const categories = await listCategories(true);
  res.json({ categories });
}

export async function getAllCategoriesAdmin(req, res) {
  await reconcileExpiredPremiumSellers();
  const categories = await listCategories(false);
  res.json({ categories });
}

export async function createCategoryHandler(req, res) {
  const name = cleanString(req.body?.name, 80);
  const description = cleanString(req.body?.description, 500);
  const image = cleanString(req.body?.image, 500);
  if (!name) throw httpError(400, "Category name is required");
  if (image && !/^https?:\/\//i.test(image)) throw httpError(400, "Image must be a valid URL");

  const exists = await categoryCollection().findOne({
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  });
  if (exists) throw httpError(409, "Category name already exists");

  const doc = {
    _id: new ObjectId(),
    name,
    description,
    image,
    isActive: req.body?.isActive !== false,
    createdAt: new Date(),
  };
  const result = await createCategory(doc);
  res.status(201).json({ category: { ...doc, _id: result.insertedId.toString() } });
}

export async function updateCategoryHandler(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid category ID");
  const existing = await getCategoryById(id);
  if (!existing) throw httpError(404, "Category not found");

  const updates = {};
  if (req.body.name !== undefined) {
    const name = cleanString(req.body.name, 80);
    if (!name) throw httpError(400, "Category name is required");
    updates.name = name;
  }
  if (req.body.description !== undefined) updates.description = cleanString(req.body.description, 500);
  if (req.body.image !== undefined) {
    const image = cleanString(req.body.image, 500);
    if (image && !/^https?:\/\//i.test(image)) throw httpError(400, "Image must be a valid URL");
    updates.image = image;
  }
  if (updates.name) {
    const escaped = updates.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const duplicate = await categoryCollection().findOne({
      _id: { $ne: new ObjectId(id) },
      name: { $regex: `^${escaped}$`, $options: "i" },
    });
    if (duplicate) throw httpError(409, "Category name already exists");
  }
  if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
  if (!Object.keys(updates).length) throw httpError(400, "No fields to update");

  await updateCategory(id, updates);
  res.json({ message: "Category updated successfully" });
}

export async function deleteCategoryHandler(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid category ID");
  const existing = await getCategoryById(id);
  if (!existing) throw httpError(404, "Category not found");
  const count = await countListingsInCategory(id);
  if (count > 0) throw httpError(400, "Cannot delete a category that has listings attached");
  await deleteCategory(id);
  res.json({ message: "Category deleted successfully" });
}
