import { getAdminStats, getSellerStats, getPublicStats } from "./model.js";

export async function adminStats(req, res) {
  res.json(await getAdminStats());
}

export async function sellerStats(req, res) {
  res.json(await getSellerStats(req.userId));
}

export async function publicStats(req, res) {
  res.json(await getPublicStats());
}
