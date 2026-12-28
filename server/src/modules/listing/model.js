import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { escapeRegex, parsePage } from "../../utils/helpers.js";

const SORT_MAP = {
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  popular: { views: -1, createdAt: -1 },
};

export function listingCollection() {
  return getDB().collection("listings");
}

function detailStages() {
  return [
    {
      $lookup: {
        from: "categories",
        localField: "categoryId",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "sellerId",
        foreignField: "_id",
        as: "sellerRaw",
      },
    },
    { $unwind: { path: "$sellerRaw", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        seller: {
          _id: "$sellerRaw._id",
          name: "$sellerRaw.name",
          businessName: "$sellerRaw.businessName",
          businessDescription: "$sellerRaw.businessDescription",
          profileImage: { $ifNull: ["$sellerRaw.profileImage", "$sellerRaw.image"] },
          createdAt: "$sellerRaw.createdAt",
        },
        category: {
          _id: "$category._id",
          name: "$category.name",
          description: "$category.description",
          image: "$category.image",
        },
      },
    },
    { $project: { sellerRaw: 0 } },
  ];
}

/**
 * Restricts public listings to approved, active sellers whose accounts are not
 * banned or suspended. Public buyer pages must never expose listings from
 * sellers that an administrator has suspended or banned.
 */
export function sellerVisibilityStages() {
  return [
    { $lookup: { from: "users", localField: "sellerId", foreignField: "_id", as: "_sellerAccount" } },
    { $unwind: "$_sellerAccount" },
    {
      $match: {
        "_sellerAccount.role": "seller",
        "_sellerAccount.sellerStatus": "approved",
        "_sellerAccount.isBanned": { $ne: true },
      },
    },
    { $project: { _sellerAccount: 0 } },
  ];
}

export async function publicListingMatch(query = {}) {
  const match = {
    status: { $in: ["approved", "active"] },
    isActive: { $ne: false },
  };
  const q = String(query.q || "").trim();
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    match.$or = [{ title: regex }, { description: regex }];
  }
  if (query.category) {
    if (/^[0-9a-fA-F]{24}$/.test(query.category)) match.categoryId = new ObjectId(query.category);
  }
  if (query.condition && ["new", "like-new", "used", "refurbished"].includes(query.condition)) {
    match.condition = query.condition;
  }
  const minPrice = Number(query.minPrice);
  const maxPrice = Number(query.maxPrice);
  if (query.minPrice !== undefined && query.minPrice !== "" && Number.isFinite(minPrice)) {
    match.price = { ...(match.price || {}), $gte: minPrice };
  }
  if (query.maxPrice !== undefined && query.maxPrice !== "" && Number.isFinite(maxPrice)) {
    match.price = { ...(match.price || {}), $lte: maxPrice };
  }
  if (query.location) {
    match.location = new RegExp(escapeRegex(String(query.location).trim()), "i");
  }
  return match;
}

export async function listPublicListings(query = {}) {
  const { page, limit, skip } = parsePage(query, 12);
  const match = await publicListingMatch(query);
  const sort = SORT_MAP[query.sort] || SORT_MAP.newest;
  const [result] = await listingCollection()
    .aggregate([
      { $match: match },
      ...sellerVisibilityStages(),
      { $sort: sort },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            ...detailStages(),
            {
              $lookup: {
                from: "reviews",
                let: { sid: "$sellerId" },
                pipeline: [
                  { $match: { $expr: { $eq: ["$sellerId", "$$sid"] } } },
                  { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
                ],
                as: "ratingStats",
              },
            },
            {
              $addFields: {
                sellerRating: { $ifNull: [{ $arrayElemAt: ["$ratingStats.avg", 0] }, 0] },
                sellerReviewCount: { $ifNull: [{ $arrayElemAt: ["$ratingStats.count", 0] }, 0] },
              },
            },
            { $project: { ratingStats: 0 } },
          ],
          meta: [{ $count: "total" }],
        },
      },
    ])
    .toArray();
  const total = result?.meta?.[0]?.total || 0;
  return {
    items: result?.items || [],
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getFeaturedListings(limit = 6) {
  return listingCollection()
    .aggregate([
      {
        $match: {
          isFeatured: true,
          status: { $in: ["approved", "active"] },
          isActive: { $ne: false },
        },
      },
      ...sellerVisibilityStages(),
      { $sort: { createdAt: -1 } },
      { $limit: limit },
      ...detailStages(),
    ])
    .toArray();
}

export async function getListingDetails(id, publicOnly = true) {
  const match = { _id: new ObjectId(id) };
  if (publicOnly) {
    match.status = { $in: ["approved", "active"] };
    match.isActive = { $ne: false };
  }
  const [listing] = await listingCollection()
    .aggregate([
      { $match: match },
      ...(publicOnly ? sellerVisibilityStages() : []),
      ...detailStages(),
      {
        $lookup: {
          from: "reviews",
          localField: "sellerId",
          foreignField: "sellerId",
          as: "sellerReviews",
        },
      },
      {
        $addFields: {
          sellerRating: {
            $cond: [
              { $gt: [{ $size: "$sellerReviews" }, 0] },
              { $avg: "$sellerReviews.rating" },
              0,
            ],
          },
          sellerReviewCount: { $size: "$sellerReviews" },
        },
      },
      { $project: { sellerReviews: 0 } },
    ])
    .toArray();
  return listing || null;
}

export async function incrementListingViews(id) {
  return listingCollection().updateOne({ _id: new ObjectId(id) }, { $inc: { views: 1 } });
}

export async function getSellerListings(sellerId) {
  return listingCollection()
    .aggregate([
      { $match: { sellerId: new ObjectId(sellerId) } },
      { $sort: { createdAt: -1 } },
      ...detailStages(),
    ])
    .toArray();
}

export async function getSellerListingById(id, sellerId) {
  return listingCollection().findOne({ _id: new ObjectId(id), sellerId: new ObjectId(sellerId) });
}

export async function countOrdersForListing(listingId) {
  return getDB().collection("orders").countDocuments({ listingId: new ObjectId(listingId) });
}

export async function countActiveOrdersForListing(listingId) {
  return getDB().collection("orders").countDocuments({
    listingId: new ObjectId(listingId),
    $or: [
      { status: { $in: ["confirmed", "shipped", "delivered"] } },
      { paymentStatus: "paid", status: { $nin: ["cancelled", "refunded"] } },
    ],
  });
}

export async function listAdminListings(query = {}) {
  const { page, limit, skip } = parsePage(query, 10);
  const match = {};
  if (query.status && query.status !== "all") match.status = query.status;
  if (query.q) {
    const regex = new RegExp(escapeRegex(String(query.q).trim()), "i");
    match.$or = [{ title: regex }, { description: regex }, { location: regex }];
  }
  if (query.category && /^[0-9a-fA-F]{24}$/.test(query.category)) {
    match.categoryId = new ObjectId(query.category);
  }
  if (query.condition && ["new", "like-new", "used", "refurbished"].includes(query.condition)) {
    match.condition = query.condition;
  }
  const sort =
    query.sort === "oldest"
      ? { createdAt: 1 }
      : query.sort === "price_asc"
        ? { price: 1 }
        : query.sort === "price_desc"
          ? { price: -1 }
          : { createdAt: -1 };

  const [result] = await listingCollection()
    .aggregate([
      { $match: match },
      { $sort: sort },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: limit }, ...detailStages()],
          meta: [{ $count: "total" }],
        },
      },
    ])
    .toArray();
  const total = result?.meta?.[0]?.total || 0;
  return {
    items: result?.items || [],
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function removeListing(id) {
  const listingId = new ObjectId(id);
  const orders = await countOrdersForListing(id);
  if (orders > 0) {
    await listingCollection().updateOne(
      { _id: listingId },
      {
        $set: {
          status: "removed",
          isActive: false,
          isFeatured: false,
          removedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );
  } else {
    await listingCollection().deleteOne({ _id: listingId });
  }
  await getDB()
    .collection("users")
    .updateMany({ wishlist: id }, { $pull: { wishlist: id } });
  return { archived: orders > 0 };
}
