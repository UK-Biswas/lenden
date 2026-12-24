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
import { notify } from "../notification/service.js";
import { httpError, isValidId, cleanString } from "../../utils/helpers.js";

export async function submitApplication(req, res) {
  if (req.user.role === "admin") throw httpError(400, "Admins do not need seller access");
  if (req.user.role === "seller" && req.user.sellerStatus === "approved") {
    throw httpError(400, "You are already an approved seller");
  }
  if (req.user.role === "seller" && req.user.sellerStatus === "suspended") {
    throw httpError(403, "Suspended seller accounts cannot submit applications. Contact support@lenden.com.");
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
  // A pending application puts the buyer account into a pending-seller state
  // so the seller dashboard shows the review status and unlocks on approval.
  await userCollection().updateOne(
    { _id: new ObjectId(req.userId) },
    {
      $set: {
        businessName,
        businessDescription,
        role: "seller",
        sellerStatus: "pending",
        updatedAt: now,
      },
    }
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
  const appStatus = status === "suspended" ? undefined : status;
  const [sellers, applications] = await Promise.all([listSellers(status), listApplications(appStatus)]);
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
  } else {
    await userCollection().updateOne(
      { _id: app.userId },
      {
        $set: {
          role: "user",
          sellerStatus: "rejected",
          updatedAt: now,
        },
      }
    );
  }
  await notify(app.userId, {
    type: status === "approved" ? "seller_application_approved" : "seller_application_rejected",
    title: status === "approved" ? "Seller application approved" : "Seller application rejected",
    message:
      status === "approved"
        ? `Your application for "${app.businessName}" was approved. Your seller dashboard is now unlocked.`
        : `Your application for "${app.businessName}" was rejected. You can update your details and reapply.`,
    link: status === "approved" ? "/dashboard/seller" : "/dashboard/user/become-seller",
    meta: { applicationId: id },
  });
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
  await notify(target._id, {
    type: status === "approved" ? "seller_application_approved" : "seller_application_rejected",
    title: status === "approved" ? "Seller account approved" : "Seller account rejected",
    message:
      status === "approved"
        ? "Your seller account is now approved. You can create listings from your seller dashboard."
        : "Your seller account request was rejected. You can apply again from Become a Seller.",
    link: status === "approved" ? "/dashboard/seller" : "/dashboard/user/become-seller",
  });
  res.json({ message: `Seller account ${status}` });
}

export async function adminSuspendSeller(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) throw httpError(400, "Invalid seller ID");
  const suspended = Boolean(req.body?.suspended);
  const target = await userCollection().findOne({ _id: new ObjectId(id), role: "seller" });
  if (!target) throw httpError(404, "Seller account not found");
  if (!["approved", "suspended"].includes(target.sellerStatus)) {
    throw httpError(400, "Only approved or suspended sellers can be suspended or reactivated here");
  }
  await userCollection().updateOne(
    { _id: target._id },
    { $set: { sellerStatus: suspended ? "suspended" : "approved", updatedAt: new Date() } }
  );
  await notify(target._id, {
    type: suspended ? "seller_suspended" : "seller_reactivated",
    title: suspended ? "Seller account suspended" : "Seller account reactivated",
    message: suspended
      ? "Your seller account was suspended by an administrator. Your listings are hidden from the marketplace while suspended."
      : "Your seller account was reactivated. You can manage your listings and sales again.",
    link: "/dashboard/seller",
  });
  res.json({
    message: suspended ? "Seller suspended and listings hidden from the marketplace" : "Seller reactivated",
    sellerStatus: suspended ? "suspended" : "approved",
  });
}
