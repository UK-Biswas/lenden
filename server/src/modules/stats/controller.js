import { getAdminStats, getSellerStats, getPublicStats } from "./model.js";
import {
  reconcileExpiredPremiumSellers,
  reconcileSellerActiveListings,
} from "../subscription/model.js";

export async function adminStats(req, res) {
  await reconcileExpiredPremiumSellers();
  res.json(await getAdminStats());
}

export async function sellerStats(req, res) {
  await reconcileSellerActiveListings(req.userId, req.user);
  res.json(await getSellerStats(req.userId));
}

export async function publicStats(req, res) {
  await reconcileExpiredPremiumSellers();
  res.json(await getPublicStats());
}
