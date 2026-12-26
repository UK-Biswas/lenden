"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  MapPin,
  Package,
  Pencil,
  RefreshCw,
  ShoppingBag,
  Star,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { CONDITION_LABELS, formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Order, Review } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/states";
import OrderStatusTracker from "@/components/dashboard/order-status-tracker";

const FILTERS = ["all", "pending", "confirmed", "shipped", "delivered", "cancelled", "refunded"];

function isValidPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return /^[0-9+\-\s()]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

export default function BuyerOrdersView({
  title = "My Orders",
  description = "Track every order from payment to delivery and review delivered purchases.",
  detailBase = "/dashboard/user/orders",
}: {
  title?: string;
  description?: string;
  detailBase?: string;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [addressOrder, setAddressOrder] = useState<Order | null>(null);
  const [addressValue, setAddressValue] = useState("");
  const [phoneValue, setPhoneValue] = useState("");
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressError, setAddressError] = useState("");

  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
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
      const [ordersRes, reviewsRes] = await Promise.all([
        apiFetch<{ items: Order[] }>("/api/orders", { auth: true }),
        apiFetch<{ items: Review[] }>("/api/reviews/me", { auth: true }),
      ]);
      setOrders(ordersRes.items || []);
      const map: Record<string, Review> = {};
      for (const review of reviewsRes.items || []) map[review.orderId] = review;
      setReviews(map);
      if (silent) setError("");
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not load orders");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => load());
  }, [load, refreshKey]);

  // Poll quietly so seller status changes and timeline updates appear without a manual reload.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const visibleOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!term) return true;
      return (
        (order.snapshot?.title || order.listing?.title || "").toLowerCase().includes(term) ||
        (order.seller?.businessName || order.seller?.name || "").toLowerCase().includes(term) ||
        order._id.toLowerCase().includes(term)
      );
    });
  }, [orders, filter, search]);

  async function updateStatus(order: Order, status: string) {
    setBusyId(order._id);
    try {
      const res = await apiFetch<{ message: string; order?: Order }>(`/api/orders/${order._id}/status`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ status }),
      });
      toast.success(res.message || `Order marked as ${status}`);
      setCancelId(null);
      if (res.order) {
        setOrders((prev) => prev.map((item) => (item._id === res.order?._id ? res.order : item)));
      } else {
        setRefreshKey((k) => k + 1);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order");
    } finally {
      setBusyId(null);
    }
  }

  function openAddressModal(order: Order) {
    setAddressOrder(order);
    setAddressValue(order.shippingAddress || "");
    setPhoneValue(order.shippingPhone || order.buyer?.phone || "");
    setAddressError("");
  }

  async function saveAddress(event: React.FormEvent) {
    event.preventDefault();
    if (!addressOrder) return;
    if (addressValue.trim().length < 10) {
      setAddressError("Shipping address must be at least 10 characters.");
      return;
    }
    if (!isValidPhone(phoneValue.trim())) {
      setAddressError("Enter a valid mobile number (7 to 15 digits).");
      return;
    }
    setAddressSaving(true);
    setAddressError("");
    try {
      const res = await apiFetch<{ message: string; order?: Order }>(
        `/api/orders/${addressOrder._id}/shipping`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({
            shippingAddress: addressValue.trim(),
            shippingPhone: phoneValue.trim(),
          }),
        }
      );
      toast.success("Shipping details updated");
      if (res.order) {
        setOrders((prev) => prev.map((item) => (item._id === res.order?._id ? res.order : item)));
      }
      setAddressOrder(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : "Could not update shipping details");
    } finally {
      setAddressSaving(false);
    }
  }

  function openReviewModal(order: Order) {
    setReviewOrder(order);
    setRating(5);
    setComment("");
    setReviewError("");
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    if (!reviewOrder) return;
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
        body: JSON.stringify({ orderId: reviewOrder._id, rating, comment: comment.trim() }),
      });
      toast.success("Review submitted successfully");
      setReviewOrder(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setReviewSaving(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Orders</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            <RefreshCw /> Refresh
          </Button>
          <Link href="/listings">
            <Button variant="secondary">
              <ShoppingBag /> Browse Listings
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <Label htmlFor="orders-search" className="sr-only">Search orders</Label>
          <input
            id="orders-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by item, seller or order ID"
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm outline-none transition focus:border-secondary focus:bg-white focus:ring-2 focus:ring-accent/25"
          />
        </div>
        <div className="sm:w-52">
          <Select
            aria-label="Filter orders by status"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {FILTERS.map((status) => (
              <option key={status} value={status}>
                {status === "all" ? "All statuses" : titleCase(status)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-5 space-y-5">
        {loading ? (
          [1, 2, 3].map((i) => (
            <Card key={i} className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                <Skeleton className="h-28 w-full sm:w-36" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-9 w-40" />
                </div>
              </div>
            </Card>
          ))
        ) : error ? (
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        ) : visibleOrders.length === 0 ? (
          <EmptyState
            icon={<Package className="size-6" />}
            title={orders.length === 0 ? "No purchase requests yet" : "No orders match this filter"}
            description={
              orders.length === 0
                ? "When you place a purchase request, it will appear here with payment and delivery tracking."
                : "Try a different status filter or clear your search."
            }
            action={
              orders.length === 0 ? (
                <Link href="/listings">
                  <Button variant="secondary">Start Browsing</Button>
                </Link>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilter("all");
                    setSearch("");
                  }}
                >
                  Clear Filters
                </Button>
              )
            }
          />
        ) : (
          visibleOrders.map((order) => {
            const review = reviews[order._id];
            const snapshot = order.snapshot;
            const image = snapshot?.images?.[0] || order.listing?.images?.[0];
            const isBusy = busyId === order._id;
            const isCod = order.paymentMethod === "cod";
            const isUnpaidPending = order.status === "pending" && order.paymentStatus === "unpaid";
            const isPayable = isUnpaidPending && !isCod;
            const canConfirmDelivery = order.status === "shipped";
            const canReview = order.status === "delivered" && !review;

            return (
              <Card key={order._id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="size-3.5" /> {formatDate(order.createdAt, true)}
                    </span>
                    <span className="hidden text-border sm:inline">•</span>
                    <Link
                      href={`${detailBase}/${order._id}`}
                      className="font-mono text-[11px] font-semibold text-secondary hover:underline"
                    >
                      Order {order._id}
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
                    <Badge variant={statusTone(order.paymentStatus)}>
                      Payment: {titleCase(order.paymentStatus)}
                    </Badge>
                    {isCod && <Badge variant="outline">Cash on Delivery</Badge>}
                  </div>
                </div>

                <div className="p-4 pb-0 sm:p-5 sm:pb-0">
                  <OrderStatusTracker status={order.status} />
                </div>

                <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1.15fr_0.85fr]">
                  <div>
                    <div className="flex flex-col gap-4 sm:flex-row">
                      <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-surface-2 sm:w-36">
                        {image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={image}
                            alt={snapshot?.title || "Order item"}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="grid size-full place-items-center text-muted">
                            <Package className="size-6" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base font-semibold leading-snug text-primary">
                          {snapshot?.title || order.listing?.title || "Item"}
                        </h2>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {snapshot?.condition && (
                            <Badge variant="outline">
                              {CONDITION_LABELS[snapshot.condition] || snapshot.condition}
                            </Badge>
                          )}
                          {snapshot?.location && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted">
                              <MapPin className="size-3.5" /> {snapshot.location}
                            </span>
                          )}
                        </div>
                        <p className="mt-3 text-lg font-bold text-primary">{formatBDT(order.amount)}</p>
                        <p className="mt-1 text-xs text-muted">
                          Seller:{" "}
                          <span className="font-semibold text-foreground">
                            {order.seller?.businessName || order.seller?.name || "Lenden Seller"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-border bg-surface/60 p-3 text-xs leading-5">
                      <p className="font-semibold text-primary">Shipping details</p>
                      <p className="mt-1 whitespace-pre-line text-muted">{order.shippingAddress}</p>
                      <p className="mt-1.5 text-muted">
                        Mobile:{" "}
                        <span className="font-medium text-foreground">
                          {order.shippingPhone || order.buyer?.phone || "Not provided"}
                        </span>
                      </p>
                    </div>

                    {order.timeline && order.timeline.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Timeline</p>
                        <ol className="mt-2 space-y-1.5">
                          {order.timeline.map((step, index) => (
                            <li key={`${step.status}-${index}`} className="flex items-start gap-2 text-xs">
                              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-secondary" />
                              <span>
                                <strong className="font-semibold text-foreground">{titleCase(step.status)}</strong>
                                {step.note ? ` — ${step.note}` : ""}{" "}
                                <span className="text-muted">({formatDate(step.at, true)})</span>
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-3">
                    <Link href={`${detailBase}/${order._id}`}>
                      <Button variant="outline" className="w-full">
                        View Order Details
                      </Button>
                    </Link>
                    <div className="rounded-xl border border-border bg-white p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Next step</p>
                      {isPayable && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Complete payment to submit this order to the seller for confirmation.
                        </p>
                      )}
                      {isUnpaidPending && isCod && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Cash on Delivery order placed. Pay cash when your order is delivered.
                          Waiting for the seller to confirm your order.
                        </p>
                      )}
                      {order.status === "pending" && order.paymentStatus === "paid" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Payment verified. Waiting for the seller to confirm your order.
                        </p>
                      )}
                      {order.status === "pending" && order.paymentStatus === "failed" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Payment was not completed. You can place a new purchase request if the item
                          is still available.
                        </p>
                      )}
                      {order.status === "confirmed" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Seller confirmed your order. They will ship your item shortly.
                        </p>
                      )}
                      {order.status === "shipped" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Your item is on the way. Confirm delivery once you receive it.
                        </p>
                      )}
                      {order.status === "delivered" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Delivered. You can leave a verified review for the seller.
                        </p>
                      )}
                      {order.status === "cancelled" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">This order was cancelled.</p>
                      )}
                      {order.status === "refunded" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          This order was refunded by an administrator.
                        </p>
                      )}
                    </div>

                    <div className="grid gap-2">
                      {isUnpaidPending && (
                        <>
                          {isPayable && (
                            <Link href={`/checkout/${order._id}`}>
                              <Button variant="secondary" className="w-full">
                                Pay Now — {formatBDT(order.amount)}
                              </Button>
                            </Link>
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            <Button variant="outline" size="sm" onClick={() => openAddressModal(order)}>
                              <Pencil /> Address
                            </Button>
                            <Button
                              variant="destructive-outline"
                              size="sm"
                              onClick={() => setCancelId(order._id)}
                              disabled={isBusy}
                            >
                              <XCircle /> Cancel
                            </Button>
                          </div>
                        </>
                      )}

                      {order.status === "pending" && order.paymentStatus === "failed" && (
                        <div className="grid grid-cols-2 gap-2">
                          <Button variant="outline" size="sm" onClick={() => openAddressModal(order)} disabled>
                            <Pencil /> Address
                          </Button>
                          <Button
                            variant="destructive-outline"
                            size="sm"
                            onClick={() => setCancelId(order._id)}
                            disabled={isBusy}
                          >
                            <XCircle /> Cancel
                          </Button>
                        </div>
                      )}

                      {canConfirmDelivery && (
                        <Button
                          variant="secondary"
                          onClick={() => updateStatus(order, "delivered")}
                          disabled={isBusy}
                        >
                          {isBusy ? "Updating..." : "Mark as Delivered"}
                        </Button>
                      )}

                      {canReview && (
                        <Button variant="accent" onClick={() => openReviewModal(order)}>
                          <Star /> Leave a Review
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

                      {isUnpaidPending && (
                        <p className="flex items-start gap-1.5 text-[11px] leading-4 text-muted">
                          <XCircle className="mt-0.5 size-3.5 shrink-0" />
                          {isCod
                            ? "Cash on Delivery orders are paid in cash when delivered. You can cancel while this order is pending."
                            : "Unpaid orders are not yet confirmed. You can cancel at any time before payment."}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal
        open={Boolean(addressOrder)}
        onClose={() => !addressSaving && setAddressOrder(null)}
        title="Update shipping details"
        description="Shipping address and mobile number can only be changed while the order is awaiting payment."
      >
        <form onSubmit={saveAddress} className="space-y-4">
          <div>
            <Label htmlFor="buyer-order-address">Shipping address</Label>
            <Textarea
              id="buyer-order-address"
              value={addressValue}
              onChange={(event) => setAddressValue(event.target.value)}
              rows={4}
              required
            />
          </div>
          <div>
            <Label htmlFor="buyer-order-phone">Mobile number</Label>
            <Input
              id="buyer-order-phone"
              type="tel"
              inputMode="tel"
              value={phoneValue}
              onChange={(event) => setPhoneValue(event.target.value)}
              placeholder="e.g. +8801712345678"
              maxLength={30}
              required
            />
          </div>
          {addressError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {addressError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddressOrder(null)} disabled={addressSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={addressSaving}>
              {addressSaving ? "Saving..." : "Save Details"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reviewOrder)}
        onClose={() => !reviewSaving && setReviewOrder(null)}
        title="Write a review"
        description={reviewOrder?.snapshot?.title ? `Review your delivered order: ${reviewOrder.snapshot.title}` : "Review your delivered order."}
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
            <Label htmlFor="review-comment">Your review</Label>
            <Textarea
              id="review-comment"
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
            <Button type="button" variant="outline" onClick={() => setReviewOrder(null)} disabled={reviewSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={reviewSaving}>
              {reviewSaving ? "Submitting..." : "Submit Review"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelId)}
        onClose={() => !busyId && setCancelId(null)}
        onConfirm={() => {
          const order = orders.find((item) => item._id === cancelId);
          if (order) updateStatus(order, "cancelled");
        }}
        title="Cancel this purchase request?"
        description="The unpaid order will be cancelled and will no longer be payable. You can place a new request later if the item is still available."
        confirmLabel="Cancel Order"
        danger
        loading={Boolean(busyId)}
      />
    </div>
  );
}
