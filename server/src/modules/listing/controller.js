import { ObjectId } from "mongodb";
import {
  listingCollection,
  listPublicListings,
  getFeaturedListings,
  getListingDetails,
  incrementListingViews,
  getSellerListings,
  getSellerListingById,
  countActiveOrdersForListing,
  listAdminListings,
  removeListing,
  publicListingMatch,
  sellerVisibilityStages,
} from "./model.js";
import { getCategoryById } from "../category/model.js";
import { notify } from "../notification/service.js";
import {
  PUBLISHED_LISTING_STATUSES,
  assertListingQuota,
  reconcileExpiredPremiumSellers,
  reconcileSellerActiveListings,
  withSellerListingLock,
} from "../subscription/model.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

const CONDITIONS = ["new", "like-new", "used", "refurbished"];

function validateImageUrl(image) {
  return typeof image === "string" && /^https?:\/\/\S+$/i.test(image.trim());
}

function parseListingBody(body, partial = false) {
  const data = {};
  if (!partial || body.title !== undefined) {
    const title = cleanString(body.title, 120);
    if (title.length < 3) throw httpError(400, "Title must be at least 3 characters");
    data.title = title;
  }
  if (!partial || body.description !== undefined) {
    const description = cleanString(body.description, 4000);
    if (description.length < 10) throw httpError(400, "Description must be at least 10 characters");
    data.description = description;
  }
  if (!partial || body.categoryId !== undefined) {
    if (!isValidId(body.categoryId)) throw httpError(400, "A valid category is required");
    data.categoryId = new ObjectId(body.categoryId);
  }
  if (!partial || body.condition !== undefined) {
    if (!CONDITIONS.includes(body.condition)) throw httpError(400, "Invalid condition");
    data.condition = body.condition;
  }
  if (!partial || body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0 || price > 100000000) {
      throw httpError(400, "Price must be a positive number");
    }
    data.price = Math.round(price * 100) / 100;
  }
  if (!partial || body.location !== undefined) {
    const location = cleanString(body.location, 100);
    if (location.length < 2) throw httpError(400, "Location is required");
    data.location = location;
  }
  if (!partial || body.images !== undefined) {
    if (!Array.isArray(body.images) || body.images.length < 1 || body.images.length > 6) {
      throw httpError(400, "Provide between 1 and 6 images");
    }
    const images = body.images.map((img) => String(img).trim());
    if (!images.every(validateImageUrl)) throw httpError(400, "All images must be valid URLs");
    data.images = images;
  }
  return data;
}

export async function listListings(req, res) {
  await reconcileExpiredPremiumSellers();
  res.json(await listPublicListings(req.query));
}

export async function featuredListings(req, res) {
  await reconcileExpiredPremiumSellers();
  const items = await getFeaturedListings(6);
  res.json({ items });
}

export async function listingDetails(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  await reconcileExpiredPremiumSellers();
  const listing = await getListingDetails(id, true);
  if (!listing) throw httpError(404, "Listing not found");
  await incrementListingViews(id);
  res.json({ listing });
}

export async function createListing(req, res) {
  const data = parseListingBody(req.body || {});
  const category = await getCategoryById(data.categoryId.toString());
  if (!category || !category.isActive) throw httpError(400, "Selected category is unavailable");

  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    ...data,
    sellerId: new ObjectId(req.userId),
    status: "pending",
    isActive: true,
    isFeatured: false,
    views: 0,
    createdAt: now,
    updatedAt: now,
  };
  await withSellerListingLock(req.userId, async () => {
    await assertListingQuota(req.userId);
    await listingCollection().insertOne(doc);
  });
  res.status(201).json({
    message: "Listing submitted for admin approval",
    listing: { ...doc, _id: doc._id.toString(), categoryId: doc.categoryId.toString(), sellerId: doc.sellerId.toString() },
  });
}

export async function updateListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const existing = await listingCollection().findOne({ _id: new ObjectId(id) });
  if (!existing) throw httpError(404, "Listing not found");
  if (String(existing.sellerId) !== req.userId) throw httpError(403, "You can only edit your own listings");
  if (existing.status === "sold" || (await countActiveOrdersForListing(id)) > 0) {
    throw httpError(400, "This listing has an active confirmed order and can no longer be edited");
  }

  const data = parseListingBody(req.body || {}, true);
  if (!Object.keys(data).length) throw httpError(400, "No fields to update");
  if (data.categoryId) {
    const category = await getCategoryById(data.categoryId.toString());
    if (!category || !category.isActive) throw httpError(400, "Selected category is unavailable");
  }

  await withSellerListingLock(req.userId, async () => {
    const fresh = await listingCollection().findOne({ _id: new ObjectId(id) });
    if (!fresh) throw httpError(404, "Listing not found");
    if (String(fresh.sellerId) !== req.userId) {
      throw httpError(403, "You can only edit your own listings");
    }
    if (fresh.status === "sold" || (await countActiveOrdersForListing(id)) > 0) {
      throw httpError(400, "This listing has an active confirmed order and can no longer be edited");
    }
    // Editing a listing that already occupies a slot keeps that slot. Resubmitting
    // a rejected, sold, removed or deactivated listing creates an active pending
    // listing again, so it must fit within the free-plan limit.
    const occupiesSlot =
      PUBLISHED_LISTING_STATUSES.includes(fresh.status) && fresh.isActive !== false;
    if (!occupiesSlot) {
      await assertListingQuota(req.userId, { excludeListingId: id });
    }
    await listingCollection().updateOne(
      { _id: new ObjectId(id) },
      {
        $set: { ...data, status: "pending", isActive: true, updatedAt: new Date() },
        $unset: { deactivatedAt: "", deactivatedReason: "" },
      }
    );
  });
  res.json({ message: "Listing updated and sent for admin approval" });
}

export async function deleteListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const existing = await listingCollection().findOne({ _id: new ObjectId(id) });
  if (!existing) throw httpError(404, "Listing not found");
  if (String(existing.sellerId) !== req.userId) throw httpError(403, "You can only delete your own listings");
  if ((await countActiveOrdersForListing(id)) > 0) {
    throw httpError(400, "Cannot delete a listing with an active confirmed order");
  }
  const result = await removeListing(id);
  res.json({
    message: result.archived
      ? "Listing removed from marketplace; historical order records are preserved"
      : "Listing deleted successfully",
  });
}

export async function sellerListings(req, res) {
  await reconcileSellerActiveListings(req.userId, req.user);
  const items = await getSellerListings(req.userId);
  res.json({ items });
}

export async function sellerListingById(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const listing = await getSellerListingById(id, req.userId);
  if (!listing) throw httpError(404, "Listing not found");
  res.json({ listing });
}

function isLiveListingStatus(status) {
  return status === "approved" || status === "active";
}

export async function activateSellerListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const result = await withSellerListingLock(req.userId, async () => {
    const existing = await listingCollection().findOne({ _id: new ObjectId(id) });
    if (!existing) throw httpError(404, "Listing not found");
    if (String(existing.sellerId) !== req.userId) {
      throw httpError(403, "You can only activate your own listings");
    }
    if (!isLiveListingStatus(existing.status)) {
      throw httpError(400, "Only approved listings can be activated. Pending listings go live after admin approval.");
    }
    if (existing.isActive !== false) {
      return { listing: existing, alreadyActive: true };
    }
    await assertListingQuota(req.userId, { excludeListingId: id });
    const now = new Date();
    await listingCollection().updateOne(
      { _id: existing._id, isActive: false },
      {
        $set: { isActive: true, activatedAt: now, updatedAt: now },
        $unset: { deactivatedAt: "", deactivatedReason: "" },
      }
    );
    const listing = await listingCollection().findOne({ _id: existing._id });
    return { listing, alreadyActive: false };
  });
  res.json({
    message: result.alreadyActive
      ? "Listing is already active"
      : "Listing activated and now visible to buyers",
    alreadyActive: result.alreadyActive,
    listing: result.listing,
  });
}

export async function deactivateSellerListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const result = await withSellerListingLock(req.userId, async () => {
    const existing = await listingCollection().findOne({ _id: new ObjectId(id) });
    if (!existing) throw httpError(404, "Listing not found");
    if (String(existing.sellerId) !== req.userId) {
      throw httpError(403, "You can only deactivate your own listings");
    }
    if (!isLiveListingStatus(existing.status)) {
      throw httpError(400, "Only approved listings can be deactivated");
    }
    if (existing.isActive === false) {
      return { listing: existing, alreadyInactive: true };
    }
    const now = new Date();
    await listingCollection().updateOne(
      { _id: existing._id, isActive: { $ne: false } },
      {
        $set: {
          isActive: false,
          deactivatedAt: now,
          deactivatedReason: "Deactivated by seller",
          updatedAt: now,
        },
      }
    );
    const listing = await listingCollection().findOne({ _id: existing._id });
    return { listing, alreadyInactive: false };
  });
  res.json({
    message: result.alreadyInactive
      ? "Listing is already deactivated"
      : "Listing deactivated. It is hidden from buyers and remains saved.",
    alreadyInactive: result.alreadyInactive,
    listing: result.listing,
  });
}

export async function adminListings(req, res) {
  res.json(await listAdminListings(req.query));
}

export async function adminModerateListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status)) throw httpError(400, "Status must be approved or rejected");
  const initial = await listingCollection().findOne({ _id: new ObjectId(id) });
  if (!initial) throw httpError(404, "Listing not found");
  if (initial.status !== "pending") {
    throw httpError(400, "Only listings that are pending review can be approved or rejected");
  }
  await withSellerListingLock(initial.sellerId, async () => {
    const existing = await listingCollection().findOne({ _id: new ObjectId(id) });
    if (!existing) throw httpError(404, "Listing not found");
    if (existing.status !== "pending") {
      throw httpError(400, "Only listings that are pending review can be approved or rejected");
    }
    if (status === "approved") {
      await assertListingQuota(existing.sellerId.toString(), { excludeListingId: id });
    }
    const now = new Date();
    const result = await listingCollection().updateOne(
      { _id: new ObjectId(id), status: "pending" },
      {
        $set: {
          status,
          updatedAt: now,
          reviewedBy: new ObjectId(req.userId),
          ...(status === "approved"
            ? { isActive: true, activatedAt: existing.activatedAt || now }
            : { isFeatured: false }),
        },
        ...(status === "approved"
          ? { $unset: { deactivatedAt: "", deactivatedReason: "" } }
          : {}),
      }
    );
    if (!result.modifiedCount) throw httpError(409, "Listing status changed; please refresh and try again");
    await notify(existing.sellerId, {
      type: status === "approved" ? "listing_approved" : "listing_rejected",
      title: status === "approved" ? "Listing approved" : "Listing rejected",
      message:
        status === "approved"
          ? `Your listing "${existing.title}" is now live on Bechedaw.com.`
          : `Your listing "${existing.title}" was rejected by an administrator. Update it and resubmit for review.`,
      link: "/dashboard/seller/listings",
      meta: { listingId: id },
    });
  });
  res.json({ message: `Listing ${status}` });
}

export async function adminFeatureListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const isFeatured = Boolean(req.body?.isFeatured);
  const result = await listingCollection().updateOne(
    { _id: new ObjectId(id) },
    { $set: { isFeatured, updatedAt: new Date() } }
  );
  if (!result.matchedCount) throw httpError(404, "Listing not found");
  res.json({ message: isFeatured ? "Listing featured" : "Listing removed from featured" });
}

export async function adminDeleteListing(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid listing ID");
  const existing = await listingCollection().findOne({ _id: new ObjectId(id) });
  if (!existing) throw httpError(404, "Listing not found");
  const result = await removeListing(id);
  res.json({ message: result.archived ? "Listing archived (order history preserved)" : "Listing deleted" });
}

export async function publicContext(req, res) {
  await reconcileExpiredPremiumSellers();
  const match = await publicListingMatch({});
  const listings = await listingCollection()
    .aggregate([
      { $match: match },
      ...sellerVisibilityStages(),
      { $sort: { isFeatured: -1, createdAt: -1 } },
      { $limit: 60 },
      {
        $lookup: { from: "categories", localField: "categoryId", foreignField: "_id", as: "category" },
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          title: 1,
          price: 1,
          condition: 1,
          location: 1,
          status: 1,
          category: "$category.name",
          description: { $substrCP: ["$description", 0, 220] },
          createdAt: 1,
        },
      },
    ])
    .toArray();
  res.json({ listings });
}
