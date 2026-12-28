import express from "express";
import cors from "cors";
import { databaseMiddleware } from "./middleware/databaseMiddleware.js";
import { verifyToken } from "./middleware/verifyToken.js";
import { publicContext } from "./modules/listing/controller.js";
import categoryRoutes from "./modules/category/route.js";
import listingRoutes, { sellerListingsRouter, adminListingsRouter } from "./modules/listing/route.js";
import { usersRouter, adminUsersRouter } from "./modules/user/route.js";
import { ordersRouter, sellerOrdersRouter, adminOrdersRouter } from "./modules/order/route.js";
import { paymentsRouter, sellerPaymentsRouter, adminPaymentsRouter } from "./modules/payment/route.js";
import { stripeWebhook } from "./modules/payment/controller.js";
import { reviewsRouter, adminReviewsRouter } from "./modules/review/route.js";
import { sellerApplicationsRouter, adminSellersRouter } from "./modules/seller/route.js";
import subscriptionRoutes, { adminSubscriptionRoutes } from "./modules/subscription/route.js";
import statsRoutes from "./modules/stats/route.js";
import uploadRoutes from "./modules/upload/route.js";
import notificationRoutes from "./modules/notification/route.js";
import chatRoutes from "./modules/chat/route.js";

const app = express();

const allowedOrigins = [process.env.CLIENT_URL || "http://localhost:3000", "http://localhost:3000"].filter(
  (v, i, a) => v && a.indexOf(v) === i
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Stripe webhook needs the raw request body for signature verification and a
// live database connection even on a cold start.
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  databaseMiddleware,
  stripeWebhook
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.json({ name: "Bechedaw.com API", status: "ok", database: process.env.DB_NAME || "lenden" });
});

app.use(databaseMiddleware);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.get("/api/ai/context", publicContext);

app.use("/api/categories", categoryRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/seller/listings", sellerListingsRouter);
app.use("/api/admin/listings", adminListingsRouter);
app.use("/api/users", usersRouter);
app.use("/api/admin/users", adminUsersRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/seller/orders", sellerOrdersRouter);
app.use("/api/admin/orders", adminOrdersRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/seller/payments", sellerPaymentsRouter);
app.use("/api/seller/subscription", subscriptionRoutes);
app.use("/api/admin/subscriptions", adminSubscriptionRoutes);
app.use("/api/admin/payments", adminPaymentsRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/admin/reviews", adminReviewsRouter);
app.use("/api/seller-applications", sellerApplicationsRouter);
app.use("/api/admin/sellers", adminSellersRouter);
app.use("/api/stats", statsRoutes);
app.use("/api/uploads", verifyToken, uploadRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/chat", chatRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((error, req, res, _next) => {
  const status = error.status || (error.name === "MulterError" ? 400 : 500);
  if (status >= 500) console.error("API error:", error);
  if (res.headersSent) return;
  res.status(status).json({
    message: status >= 500 && !error.status ? "Internal server error" : error.message || "Request failed",
  });
});

export default app;
