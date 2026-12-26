import express from "express";
import {
  createOrderHandler,
  myOrders,
  sellerOrders,
  orderDetails,
  updateShipping,
  selectPaymentMethod,
  updateOrderStatus,
  adminOrders,
  adminOrderDetail,
  adminRefundOrder,
} from "./controller.js";
import { verifyToken, requireRole, requireApprovedSeller } from "../../middleware/verifyToken.js";

export const ordersRouter = express.Router();
ordersRouter.post("/", verifyToken, createOrderHandler);
ordersRouter.get("/", verifyToken, myOrders);
ordersRouter.get("/:id", verifyToken, orderDetails);
ordersRouter.patch("/:id/shipping", verifyToken, updateShipping);
ordersRouter.patch("/:id/payment-method", verifyToken, selectPaymentMethod);
ordersRouter.patch("/:id/status", verifyToken, updateOrderStatus);

export const sellerOrdersRouter = express.Router();
sellerOrdersRouter.get("/", verifyToken, requireApprovedSeller, sellerOrders);

export const adminOrdersRouter = express.Router();
adminOrdersRouter.get("/", verifyToken, requireRole("admin"), adminOrders);
adminOrdersRouter.get("/:id", verifyToken, requireRole("admin"), adminOrderDetail);
adminOrdersRouter.post("/:id/refund", verifyToken, requireRole("admin"), adminRefundOrder);
