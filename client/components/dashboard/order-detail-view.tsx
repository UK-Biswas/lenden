"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Download,
  MapPin,
  Package,
  RefreshCw,
  Star,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { CONDITION_LABELS, formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Order, Payment, Review } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/states";
import OrderStatusTracker from "@/components/dashboard/order-status-tracker";

function paymentOrderId(payment: Payment) {
  return typeof payment.orderId === "string" ? payment.orderId : payment.orderId?._id || "";
}

export default function OrderDetailView({
  orderId,
  backHref = "/dashboard/user/orders",
  backLabel = "Back to My Orders",
}: {
  orderId: string;
  backHref?: string;
  backLabel?: string;
}) {
  const [order, setOrder] = useState<Order | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [busy, setBusy] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const [orderRes, reviewsRes, paymentsRes] = await Promise.all([
        apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}`, { auth: true }),
        apiFetch<{ items: Review[] }>("/api/reviews/me", { auth: true }),
        apiFetch<{ items: Payment[] }>("/api/payments/mine", { auth: true }).catch(() => ({ items: [] })),
      ]);
      setOrder(orderRes.order);
      setReview((reviewsRes.items || []).find((item) => item.orderId === orderId) || null);
      const orderPayments = (paymentsRes.items || []).filter((item) => paymentOrderId(item) === orderId);
      setPayment(orderPayments.find((item) => item.status === "paid") || orderPayments[0] || null);
      if (silent) setError("");
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not load order details");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    Promise.resolve().then(() => load());
  }, [load, refreshKey]);

  // Poll quietly so seller status updates and new timeline entries appear automatically.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function markDelivered() {
    if (!order) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string; order?: Order }>(
        `/api/orders/${order._id}/status`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ status: "delivered" }),
        }
      );
      toast.success(res.message || "Order marked as delivered");
      if (res.order) {
        setOrder(res.order);
      } else {
        setRefreshKey((k) => k + 1);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark order as delivered");
    } finally {
      setBusy(false);
    }
  }

  function openReview() {
    setRating(5);
    setComment("");
    setReviewError("");
    setReviewOpen(true);
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    if (!order) return;
    if (comment.trim().length < 2) {
      setReviewError("Please write a short review comment.");
      return;
    }
    setReviewSaving(true);
    setReviewError("");
    try {
      await apiFetch("/api/reviews", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ orderId: order._id, rating, comment: comment.trim() }),
      });
      toast.success("Review submitted successfully");
      setReviewOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setReviewSaving(false);
    }
  }

  async function downloadReceipt() {
    if (!order || order.paymentStatus !== "paid") return;
    const sellerName = order.seller?.businessName || order.seller?.name || "Bechedaw Seller";
    const buyerName = order.buyer?.name || "Buyer";
    const lines = [
      "BECHEDAW.COM - PAYMENT RECEIPT",
      "========================================",
      `Receipt generated: ${new Date().toLocaleString("en-GB")}`,
      `Order ID: ${order._id}`,
      payment ? `Transaction ID: ${payment.transactionId}` : null,
      order.paymentMethod === "cod"
        ? "Payment method: Cash on Delivery"
        : payment
          ? `Payment method: ${titleCase(payment.method)}`
          : null,
      `Payment status: ${titleCase(order.paymentStatus)}`,
      `Order status: ${titleCase(order.status)}`,
      `Order date: ${formatDate(order.createdAt, true)}`,
      "",
      `Item: ${order.snapshot?.title || order.listing?.title || "Marketplace item"}`,
      `Condition: ${CONDITION_LABELS[order.snapshot?.condition || ""] || order.snapshot?.condition || "N/A"}`,
      `Seller: ${sellerName}`,
      `Buyer: ${buyerName}`,
      `Amount paid: BDT ${Number(order.amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`,
      "",
      `Shipping address: ${order.shippingAddress}`,
      `Mobile number: ${order.shippingPhone || order.buyer?.phone || "Not provided"}`,
      "========================================",
      "This is a computer-generated receipt from Bechedaw.com.",
    ].filter((line): line is string => line !== null);
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bechedaw-receipt-${order._id.slice(-8)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Payment receipt downloaded");
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline">
          <ArrowLeft className="size-4" /> {backLabel}
        </Link>
        <ErrorState message={error || "Order not found"} onRetry={() => setRefreshKey((k) => k + 1)} />
      </div>
    );
  }

  const image = order.snapshot?.images?.[0] || order.listing?.images?.[0];
  const isCod = order.paymentMethod === "cod";
  const isUnpaidPending = order.status === "pending" && order.paymentStatus === "unpaid";
  const isFailedPending = order.status === "pending" && order.paymentStatus === "failed";
  const isPayable = order.status === "pending" && !isCod && (isUnpaidPending || isFailedPending);
  const canMarkDelivered = order.status === "shipped";
  const canReview = order.status === "delivered" && !review;
  const isPaid = order.paymentStatus === "paid";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:underline">
            <ArrowLeft className="size-3.5" /> {backLabel}
          </Link>
          <p className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-secondary">Order Details</p>
          <h1 className="mt-1.5 flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            <Package className="size-6" /> Order {order._id.slice(-8)}
          </h1>
          <p className="mt-2 font-mono text-[11px] text-muted">Order ID: {order._id}</p>
          <p className="mt-1.5 text-sm text-muted">
            Full summary of your purchase request, payment and delivery timeline.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <OrderStatusTracker status={order.status} />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
            <Badge variant={statusTone(order.paymentStatus)}>Payment: {titleCase(order.paymentStatus)}</Badge>
            {isCod && <Badge variant="outline">Cash on Delivery</Badge>}
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Calendar className="size-3.5" /> {formatDate(order.createdAt, true)}
            </span>
          </div>

          <div className="mt-5 flex flex-col gap-4 sm:flex-row">
            <div className="h-36 w-full shrink-0 overflow-hidden rounded-2xl bg-surface-2 sm:w-44">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt={order.snapshot?.title || "Order item"} className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-muted">
                  <Package className="size-8" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold leading-snug text-primary">
                {order.snapshot?.title || order.listing?.title || "Marketplace item"}
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {order.snapshot?.condition && (
                  <Badge variant="outline">
                    {CONDITION_LABELS[order.snapshot.condition] || order.snapshot.condition}
                  </Badge>
                )}
                {order.snapshot?.location && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <MapPin className="size-3.5" /> {order.snapshot.location}
                  </span>
                )}
              </div>
              {order.listingId && (
                <Link
                  href={`/listings/${order.listingId}`}
                  className="mt-3 inline-block text-xs font-semibold text-secondary hover:underline"
                >
                  View listing page
                </Link>
              )}
              <div className="mt-4 rounded-xl border border-border bg-surface/60 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Amount</p>
                <p className="mt-0.5 text-2xl font-bold text-primary">{formatBDT(order.amount)}</p>
                <p className="mt-1 text-xs text-muted">
                  Payment status: <span className="font-semibold text-foreground">{titleCase(order.paymentStatus)}</span>
                  {payment ? ` • Transaction ${payment.transactionId}` : ""}
                </p>
                {isCod && (
                  <p className="mt-1 text-xs text-muted">
                    Payment method: <span className="font-semibold text-foreground">Cash on Delivery</span>
                    {order.paymentStatus === "unpaid" ? " (pay when your order is delivered)" : ""}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-surface/60 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Shipping details</p>
            <p className="mt-1.5 whitespace-pre-line text-muted">{order.shippingAddress}</p>
            <p className="mt-2 text-xs text-muted">
              Mobile:{" "}
              <span className="font-semibold text-foreground">
                {order.shippingPhone || order.buyer?.phone || "Not provided"}
              </span>
            </p>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Seller information</h2>
            <div className="mt-4 flex items-center gap-3">
              {order.seller?.profileImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={order.seller.profileImage}
                  alt={order.seller.name || "Seller"}
                  className="size-12 rounded-2xl object-cover"
                />
              ) : (
                <span className="grid size-12 place-items-center rounded-2xl bg-secondary/10 text-secondary">
                  <UserIcon className="size-6" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-primary">
                  {order.seller?.businessName || order.seller?.name || "Bechedaw Seller"}
                </p>
                {order.seller?.businessName && order.seller?.name && (
                  <p className="truncate text-xs text-muted">{order.seller.name}</p>
                )}
              </div>
            </div>
            <div className="mt-4 space-y-1.5 text-xs text-muted">
              {order.seller?.email && (
                <p>
                  Email: <span className="font-medium text-foreground">{order.seller.email}</span>
                </p>
              )}
              {order.seller?.phone && (
                <p>
                  Phone: <span className="font-medium text-foreground">{order.seller.phone}</span>
                </p>
              )}
              {order.seller?.address && (
                <p>
                  Location: <span className="font-medium text-foreground">{order.seller.address}</span>
                </p>
              )}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Order actions</h2>
            <div className="mt-4 grid gap-2">
              {isPayable && (
                <Link href={`/checkout/${order._id}`}>
                  <Button variant="secondary" className="w-full">
                    {isFailedPending ? "Retry Payment" : "Pay Now"} • {formatBDT(order.amount)}
                  </Button>
                </Link>
              )}
              {canMarkDelivered && (
                <Button variant="secondary" onClick={markDelivered} disabled={busy}>
                  {busy ? "Updating..." : "Mark as Delivered"}
                </Button>
              )}
              {canReview && (
                <Button variant="accent" onClick={openReview}>
                  <Star /> Leave a Review
                </Button>
              )}
              {isPaid && (
                <Button variant="outline" onClick={downloadReceipt}>
                  <Download /> Download Receipt
                </Button>
              )}
              {order.status === "delivered" && review && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-800">Your review</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" /> {review.rating}.0
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-amber-900/80">{review.comment}</p>
                </div>
              )}
              {!isUnpaidPending && !isFailedPending && !canMarkDelivered && !canReview && !isPaid && (
                <p className="text-xs leading-5 text-muted">
                  No actions are available for this order right now.
                </p>
              )}
              <p className="mt-1 text-[11px] leading-4 text-muted">
                {isUnpaidPending &&
                  (isCod
                    ? "Cash on Delivery selected. Pay in cash when your order is delivered. Waiting for the seller to confirm your order."
                    : "Complete payment to submit your order to the seller for confirmation.")}
                {order.status === "pending" && order.paymentStatus === "paid" &&
                  "Payment verified. The seller is preparing your order for shipment."}
                {isFailedPending &&
                  "Payment was not completed. You can retry online payment while this order is still pending."}
                {order.status === "confirmed" && "Your order is confirmed. The seller will ship your item shortly."}
                {order.status === "shipped" && "Your item is on the way. Mark it as delivered once you receive it."}
                {order.status === "delivered" && "Delivered. You can leave one verified review for this order."}
                {order.status === "cancelled" && "This order was cancelled."}
                {order.status === "refunded" && "This order was refunded by an administrator."}
              </p>
            </div>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-primary">Order timeline</h2>
        {order.timeline && order.timeline.length > 0 ? (
          <ol className="mt-4 space-y-4">
            {order.timeline.map((step, index) => (
              <li key={`${step.status}-${index}`} className="flex gap-3">
                <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-secondary/10 text-[10px] font-bold text-secondary">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">{titleCase(step.status)}</p>
                  {step.note && <p className="mt-0.5 text-xs leading-5 text-muted">{step.note}</p>}
                  <p className="mt-0.5 text-[11px] text-muted/70">{formatDate(step.at, true)}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-muted">No timeline events have been recorded yet.</p>
        )}
      </Card>

      <Modal
        open={reviewOpen}
        onClose={() => !reviewSaving && setReviewOpen(false)}
        title="Leave a review"
        description={
          order.snapshot?.title
            ? `Review your delivered order: ${order.snapshot.title}`
            : "Review your delivered order."
        }
      >
        <form onSubmit={submitReview} className="space-y-4">
          <div>
            <Label>Rating</Label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`${value} star${value === 1 ? "" : "s"}`}
                  className="rounded-lg p-1 transition hover:scale-110 cursor-pointer"
                >
                  <Star
                    className={`size-7 ${value <= rating ? "fill-amber-400 text-amber-400" : "text-border"}`}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-semibold text-primary">{rating}.0 / 5</span>
            </div>
          </div>
          <div>
            <Label htmlFor="order-detail-review-comment">Your review</Label>
            <Textarea
              id="order-detail-review-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="How was the item and the seller's communication?"
              rows={4}
              maxLength={1000}
              required
            />
          </div>
          {reviewError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {reviewError}
            </p>
          )}
          <p className="text-xs text-muted">
            Each delivered order can be reviewed once. Reviews cannot be edited after submission.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReviewOpen(false)} disabled={reviewSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={reviewSaving}>
              {reviewSaving ? "Submitting..." : "Submit Review"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
