import { ObjectId } from "mongodb";
import {
  sellerAppCollection,
  getLatestApplication,
  createApplication,
  getApplicationById,
  updateApplication,
  listApplications,
  listSellers,
  getSellerDetail,
} from "./model.js";
import { userCollection } from "../user/model.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

export async function submitApplication(req, res) {
  if (req.user.role === "admin") throw httpError(400, "Admins do not need seller access");
  if (req.user.role === "seller" && req.user.sellerStatus === "approved") {
    throw httpError(400, "You are already an approved seller");
  }
  const businessName = cleanString(req.body?.businessName, 120);
  const businessDescription = cleanString(req.body?.businessDescription, 1000);
  const nidOrDocument = cleanString(req.body?.nidOrDocument, 500);
  if (businessName.length < 2) throw httpError(400, "Business name must be at least 2 characters");
  if (businessDescription.length < 10) {
    throw httpError(400, "Business description must be at least 10 characters");
  }
  if (!/^https?:\/\//i.test(nidOrDocument)) {
    throw httpError(400, "Upload a valid NID or verification document");
  }

  const existing = await getLatestApplication(req.userId);
  if (existing?.status === "pending") throw httpError(409, "You already have a pending seller application");

  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    userId: new ObjectId(req.userId),
    businessName,
    businessDescription,
    nidOrDocument,
    status: "pending",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: now,
  };
  await createApplication(doc);
  await userCollection().updateOne(
    { _id: new ObjectId(req.userId) },
    { $set: { businessName, businessDescription, updatedAt: now } }
  );
  res.status(201).json({
    message: "Seller application submitted for admin review",
    application: { ...doc, _id: doc._id.toString(), userId: req.userId },
  });
}

export async function myApplication(req, res) {
  const application = await getLatestApplication(req.userId);
  res.json({
    application,
    role: req.user.role,
    sellerStatus: req.user.sellerStatus || null,
  });
}

export async function adminListSellers(req, res) {
  const status = req.query.status && req.query.status !== "all" ? String(req.query.status) : undefined;
  const [sellers, applications] = await Promise.all([listSellers(status), listApplications(status)]);
  res.json({ sellers, applications });
}

export async function adminSellerDetail(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid seller ID");
  const detail = await getSellerDetail(id);
  if (!detail) throw httpError(404, "Seller not found");
  res.json(detail);
}

export async function adminReviewApplication(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid application ID");
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status)) throw httpError(400, "Status must be approved or rejected");
  const app = await getApplicationById(id);
  if (!app) throw httpError(404, "Application not found");
  if (app.status !== "pending") throw httpError(400, "Application has already been reviewed");

  const now = new Date();
  await updateApplication(id, {
    status,
    reviewedBy: new ObjectId(req.userId),
    reviewedAt: now,
  });

  if (status === "approved") {
    await userCollection().updateOne(
      { _id: app.userId },
      {
        $set: {
          role: "seller",
          sellerStatus: "approved",
          businessName: app.businessName,
          businessDescription: app.businessDescription,
          updatedAt: now,
        },
      }
    );
  }
  res.json({ message: `Seller application ${status}`, status });
}

export async function adminApproveRegisteredSeller(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid seller ID");
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status)) throw httpError(400, "Status must be approved or rejected");
  const target = await userCollection().findOne({ _id: new ObjectId(id) });
  if (!target) throw httpError(404, "Seller account not found");
  if (target.role !== "seller" || target.sellerStatus !== "pending") {
    throw httpError(400, "Only pending seller accounts can be reviewed here");
  }
  const now = new Date();
  if (status === "approved") {
    await userCollection().updateOne(
      { _id: target._id },
      { $set: { sellerStatus: "approved", updatedAt: now } }
    );
  } else {
    await userCollection().updateOne(
      { _id: target._id },
      { $set: { role: "user", sellerStatus: "rejected", updatedAt: now } }
    );
  }
  await sellerAppCollection().updateMany(
    { userId: target._id, status: "pending" },
    { $set: { status, reviewedBy: new ObjectId(req.userId), reviewedAt: now } }
  );
  res.json({ message: `Seller account ${status}` });
}
