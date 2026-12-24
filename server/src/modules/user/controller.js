import { ObjectId } from "mongodb";
import {
  userCollection,
  getPublicUserById,
  updateUserById,
  toggleWishlist,
  getWishlistListings,
  getBuyerStats,
  listAdminUsers,
  getAdminUserDetail,
} from "./model.js";
import { notify } from "../notification/service.js";
import { httpError, isValidId, cleanString, sanitizeUser } from "../../utils/helpers.js";

export async function getMe(req, res) {
  res.json({ user: sanitizeUser(req.user) });
}

export async function updateMe(req, res) {
  const body = req.body || {};
  const updates = {};
  if (body.name !== undefined) {
    const name = cleanString(body.name, 80);
    if (name.length < 2) throw httpError(400, "Name must be at least 2 characters");
    updates.name = name;
  }
  if (body.profileImage !== undefined) {
    const image = cleanString(body.profileImage, 500);
    if (image && !/^https?:\/\//i.test(image)) throw httpError(400, "Profile image must be a valid URL");
    updates.profileImage = image;
    updates.image = image || null;
  }
  if (body.phone !== undefined) {
    const phone = cleanString(body.phone, 30);
    if (phone && !/^[0-9+\-\s()]{6,30}$/.test(phone)) throw httpError(400, "Invalid phone number");
    updates.phone = phone;
  }
  if (body.address !== undefined) updates.address = cleanString(body.address, 250);
  if (body.businessName !== undefined) updates.businessName = cleanString(body.businessName, 120);
  if (body.businessDescription !== undefined) {
    updates.businessDescription = cleanString(body.businessDescription, 1000);
  }
  if (!Object.keys(updates).length) throw httpError(400, "No fields to update");
  await updateUserById(req.userId, updates);
  const user = await getPublicUserById(req.userId);
  res.json({ message: "Profile updated successfully", user: sanitizeUser(user) });
}

export async function toggleWishlistHandler(req, res) {
  const { listingId } = req.params;
  if (!isValidId(listingId)) throw httpError(400, "Invalid listing ID");
  const result = await toggleWishlist(req.userId, listingId);
  if (!result) throw httpError(404, "Listing not found");
  res.json({ message: result.added ? "Added to wishlist" : "Removed from wishlist", ...result });
}

export async function wishlist(req, res) {
  const items = await getWishlistListings(req.userId);
  res.json({ items });
}

export async function buyerStats(req, res) {
  const stats = await getBuyerStats(req.userId);
  res.json(stats);
}

export async function adminListUsers(req, res) {
  res.json(await listAdminUsers(req.query));
}

export async function adminUserDetail(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid user ID");
  const user = await getAdminUserDetail(id);
  if (!user) throw httpError(404, "User not found");
  res.json({ user: sanitizeUser(user), orders: user.orders || [], listings: user.listings || [] });
}

export async function adminBanUser(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid user ID");
  const target = await userCollection().findOne({ _id: new ObjectId(id) });
  if (!target) throw httpError(404, "User not found");
  if (target.role === "admin") throw httpError(403, "Admin accounts cannot be banned");
  const isBanned = Boolean(req.body?.isBanned);
  await updateUserById(id, { isBanned });
  await notify(target._id, {
    type: isBanned ? "account_banned" : "account_unbanned",
    title: isBanned ? "Account banned" : "Account reinstated",
    message: isBanned
      ? "Your account was banned by an administrator. Contact support@lenden.com if you believe this is a mistake."
      : "Your account has been reinstated. You can sign in and use the marketplace again.",
    link: "/login",
  });
  res.json({ message: isBanned ? "User banned" : "User unbanned" });
}

export async function adminPromoteUser(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid user ID");
  const target = await userCollection().findOne({ _id: new ObjectId(id) });
  if (!target) throw httpError(404, "User not found");
  if (target.role === "admin") throw httpError(400, "Admin accounts cannot be changed");
  if (target.role === "seller" && target.sellerStatus === "approved") {
    throw httpError(400, "User is already an approved seller");
  }
  await updateUserById(id, { role: "seller", sellerStatus: "approved" });
  await notify(target._id, {
    type: "seller_application_approved",
    title: "Your account was promoted to seller",
    message: "An administrator approved your seller account. You can now publish listings from your seller dashboard.",
    link: "/dashboard/seller",
  });
  res.json({ message: "User promoted to seller" });
}
