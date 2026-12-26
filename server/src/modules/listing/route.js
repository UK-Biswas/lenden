import express from "express";
import {
  listListings,
  featuredListings,
  listingDetails,
  createListing,
  updateListing,
  deleteListing,
  sellerListings,
  sellerListingById,
  activateSellerListing,
  deactivateSellerListing,
  adminListings,
  adminModerateListing,
  adminFeatureListing,
  adminDeleteListing,
  publicContext,
} from "./controller.js";
import {
  verifyToken,
  requireRole,
  requireApprovedSeller,
} from "../../middleware/verifyToken.js";

const router = express.Router();
router.get("/", listListings);
router.get("/featured", featuredListings);
router.get("/context", publicContext);
router.get("/:id", listingDetails);
router.post("/", verifyToken, requireApprovedSeller, createListing);
router.put("/:id", verifyToken, requireApprovedSeller, updateListing);
router.delete("/:id", verifyToken, requireApprovedSeller, deleteListing);

export const sellerListingsRouter = express.Router();
sellerListingsRouter.get("/", verifyToken, requireApprovedSeller, sellerListings);
sellerListingsRouter.get("/:id", verifyToken, requireApprovedSeller, sellerListingById);
sellerListingsRouter.patch("/:id/activate", verifyToken, requireApprovedSeller, activateSellerListing);
sellerListingsRouter.patch("/:id/deactivate", verifyToken, requireApprovedSeller, deactivateSellerListing);

export const adminListingsRouter = express.Router();
adminListingsRouter.get("/", verifyToken, requireRole("admin"), adminListings);
adminListingsRouter.patch("/:id/status", verifyToken, requireRole("admin"), adminModerateListing);
adminListingsRouter.patch("/:id/feature", verifyToken, requireRole("admin"), adminFeatureListing);
adminListingsRouter.delete("/:id", verifyToken, requireRole("admin"), adminDeleteListing);

export default router;
