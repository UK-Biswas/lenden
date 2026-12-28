import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { sellerVisibilityStages } from "../listing/model.js";

export function categoryCollection() {
  return getDB().collection("categories");
}

export function listingCollection() {
  return getDB().collection("listings");
}

export function listCategories(onlyActive = true) {
  const match = onlyActive ? { isActive: true } : {};
  return categoryCollection()
    .aggregate([
      { $match: match },
      {
        $lookup: {
          from: "listings",
          let: { cid: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$categoryId", "$$cid"] },
                status: { $in: ["approved", "active"] },
                isActive: { $ne: false },
              },
            },
            ...sellerVisibilityStages(),
            { $count: "count" },
          ],
          as: "listingStats",
        },
      },
      {
        $addFields: {
          listingCount: { $ifNull: [{ $arrayElemAt: ["$listingStats.count", 0] }, 0] },
        },
      },
      { $project: { listingStats: 0 } },
      { $sort: { name: 1 } },
    ])
    .toArray();
}

export function getCategoryById(id) {
  return categoryCollection().findOne({ _id: new ObjectId(id) });
}

export function createCategory(data) {
  return categoryCollection().insertOne(data);
}

export function updateCategory(id, data) {
  return categoryCollection().updateOne({ _id: new ObjectId(id) }, { $set: data });
}

export function deleteCategory(id) {
  return categoryCollection().deleteOne({ _id: new ObjectId(id) });
}

export function countListingsInCategory(categoryId) {
  return listingCollection().countDocuments({ categoryId: new ObjectId(categoryId) });
}
