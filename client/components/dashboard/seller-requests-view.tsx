"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Eye,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import type { Order, User } from "@/lib/types";
import { CONDITION_LABELS, formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import OrderStatusTracker from "@/components/dashboard/order-status-tracker";

const FILTERS = ["all", "pending", "confirmed", "shipped", "delivered", "cancelled", "refunded"];

export default function SellerRequestsView({
  title = "Buyer Requests",
  description = "Review orders on your listings, ship paid orders and mark deliveries complete.",
}: {
  title?: string;
  description?: string;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await apiFetch<{ user: User }>("/api/users/me", { auth: true });
      if (me.user.role !== "seller" || me.user.sellerStatus !== "approved") {
        setPendingApproval(true);
        setOrders([]);
        return;
      }
      setPendingApproval(false);
      const res = await apiFetch<{ items: Order[] }>("/api/seller/orders", { auth: true });
      setOrders(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load buyer requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!term) return true;
      return (
        (order.snapshot?.title || "").toLowerCase().includes(term) ||
        (order.buyer?.name || "").toLowerCase().includes(term) ||
        (order.buyer?.email || "").toLowerCase().includes(term) ||
        (order.shippingPhone || order.buyer?.phone || "").toLowerCase().includes(term) ||
        (order.shippingAddress || "").toLowerCase().includes(term) ||
        order._id.toLowerCase().includes(term)
      );
    });
  }, [orders, filter, search]);

  async function updateStatus(order: Order, status: "confirmed" | "shipped" | "delivered") {
    setBusyId(order._id);
    try {
      const res = await apiFetch<{ message: string; order?: Order }>(
        `/api/orders/${order._id}/status`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ status }),
        }
      );
      toast.success(res.message || `Order marked as ${status}`);
      setRefreshKey((k) => k + 1);
      if (detailOrder?._id === order._id && res.order) setDetailOrder(res.order);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-56" />
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (pendingApproval) {
    return (
      <div>
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            {title}
          </h1>
        </div>
        <Card className="p-6 sm:p-8">
          <span className="grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-600">
            <ShieldAlert className="size-6" />
          </span>
          <h2 className="mt-4 text-xl font-bold tracking-tight text-primary">
            Approval required to receive buyer requests
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Complete your seller verification so an admin can approve your account. Once approved,
            buyers can order your listings and their requests will appear here.
          </p>
          <Link href="/dashboard/user/become-seller" className="mt-5 inline-block">
            <Button variant="secondary">Complete Verification</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by item, buyer or order ID"
            className="pl-9"
            aria-label="Search buyer requests"
          />
        </div>
        <div className="sm:w-52">
          <Select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Filter requests by status"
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
        {error ? (
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="size-6" />}
            title={orders.length === 0 ? "No buyer requests yet" : "No requests match this view"}
            description={
              orders.length === 0
                ? "When a buyer places a purchase request on one of your listings, it will appear here."
                : "Try a different status filter or search term."
            }
            action={
              orders.length === 0 ? (
                <Link href="/dashboard/seller/listings/create">
                  <Button variant="secondary">Add a Product</Button>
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
          visible.map((order) => {
            const snapshot = order.snapshot;
            const image = snapshot?.images?.[0];
            const isBusy = busyId === order._id;
            const isCod = order.paymentMethod === "cod";
            const paymentSettled = order.paymentStatus === "paid" || isCod;
            const canConfirm = order.status === "pending" && paymentSettled;
            const canShip = order.status === "confirmed" && paymentSettled;
            const canDeliver = order.status === "shipped";
            const buyerPhone = order.shippingPhone || order.buyer?.phone || "";

            return (
              <Card key={order._id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="size-3.5" /> {formatDate(order.createdAt, true)}
                    </span>
                    <span className="hidden text-border sm:inline">•</span>
                    <span className="font-mono text-[11px]">Order {order._id}</span>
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
                          {snapshot?.title || "Order item"}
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
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 rounded-xl border border-border bg-surface/60 p-3.5 text-xs leading-5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <p className="font-semibold text-primary">Buyer details</p>
                        <p className="flex items-start gap-1.5 text-muted">
                          <UserIcon className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            <span className="font-medium text-foreground">Name:</span>{" "}
                            {order.buyer?.name || "Bechedaw buyer"}
                          </span>
                        </p>
                        <p className="flex items-start gap-1.5 text-muted">
                          <Mail className="mt-0.5 size-3.5 shrink-0" />
                          <span className="break-all">
                            <span className="font-medium text-foreground">Email:</span>{" "}
                            {order.buyer?.email || "Not provided"}
                          </span>
                        </p>
                        <p className="flex items-start gap-1.5 text-muted">
                          <Phone className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            <span className="font-medium text-foreground">Mobile:</span>{" "}
                            {buyerPhone || "Not provided"}
                          </span>
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-primary">Delivery address</p>
                        <p className="whitespace-pre-line text-muted">
                          {order.shippingAddress || "Not provided"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    <div className="rounded-xl border border-border bg-white p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Fulfilment
                      </p>
                      {!paymentSettled && order.status === "pending" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Waiting for the buyer to complete payment. Do not confirm or ship unpaid orders.
                        </p>
                      )}
                      {canConfirm && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          {isCod
                            ? "Cash on Delivery order placed. Confirm this order to start fulfilment; collect payment in cash on delivery."
                            : "Payment is received. Confirm this order to let the buyer know you are preparing it for shipment."}
                        </p>
                      )}
                      {order.status === "confirmed" && paymentSettled && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          {isCod
                            ? "Order confirmed. Prepare the item, mark it as shipped when handed to the courier, and collect cash on delivery."
                            : "Order confirmed. Prepare the item and mark it as shipped when handed to the courier."}
                        </p>
                      )}
                      {order.status === "shipped" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          This order is on its way. Mark it delivered once the buyer receives it (or
                          the buyer can confirm delivery).
                        </p>
                      )}
                      {order.status === "delivered" && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          Delivered. The buyer can now leave a verified review.
                        </p>
                      )}
                      {["cancelled", "refunded"].includes(order.status) && (
                        <p className="mt-1.5 text-sm leading-5 text-muted">
                          This order is closed and requires no further action.
                        </p>
                      )}
                    </div>

                    <div className="grid gap-2">
                      {canConfirm && (
                        <Button
                          variant="secondary"
                          onClick={() => updateStatus(order, "confirmed")}
                          disabled={isBusy}
                        >
                          <CheckCircle2 /> {isBusy ? "Updating..." : "Confirm Order"}
                        </Button>
                      )}
                      {canShip && (
                        <Button
                          variant="secondary"
                          onClick={() => updateStatus(order, "shipped")}
                          disabled={isBusy}
                        >
                          <Truck /> {isBusy ? "Updating..." : "Mark as Shipped"}
                        </Button>
                      )}
                      {canDeliver && (
                        <Button
                          variant="secondary"
                          onClick={() => updateStatus(order, "delivered")}
                          disabled={isBusy}
                        >
                          <CheckCircle2 /> {isBusy ? "Updating..." : "Mark as Delivered"}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => setDetailOrder(order)}>
                        <Eye /> View Timeline & Details
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title="Order details"
        description={detailOrder ? `Order ${detailOrder._id}` : ""}
        className="max-w-xl"
      >
        {detailOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusTone(detailOrder.status)}>{titleCase(detailOrder.status)}</Badge>
              <Badge variant={statusTone(detailOrder.paymentStatus)}>
                Payment: {titleCase(detailOrder.paymentStatus)}
              </Badge>
              {detailOrder.paymentMethod === "cod" && (
                <Badge variant="outline">Cash on Delivery</Badge>
              )}
            </div>
            <div className="rounded-xl border border-border bg-surface/60 p-4 text-sm">
              <p className="font-semibold text-primary">
                {detailOrder.snapshot?.title || "Order item"}
              </p>
              <p className="mt-1 text-lg font-bold text-primary">{formatBDT(detailOrder.amount)}</p>
              <div className="mt-3 space-y-1 text-xs text-muted">
                <p>
                  <span className="font-semibold text-foreground">Buyer:</span>{" "}
                  {detailOrder.buyer?.name || "Bechedaw buyer"}
                  {detailOrder.buyer?.email ? ` · ${detailOrder.buyer.email}` : ""}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Email:</span>{" "}
                  {detailOrder.buyer?.email || "Not provided"}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Mobile:</span>{" "}
                  {detailOrder.shippingPhone || detailOrder.buyer?.phone || "Not provided"}
                </p>
              </div>
              <p className="mt-3 whitespace-pre-line border-t border-border pt-3 text-xs leading-5 text-muted">
                <span className="font-semibold text-foreground">Delivery address:</span>
                {"\n"}
                {detailOrder.shippingAddress}
              </p>
            </div>
            <OrderStatusTracker status={detailOrder.status} />
            {detailOrder.timeline && detailOrder.timeline.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Timeline</p>
                <ol className="mt-2 space-y-2.5">
                  {detailOrder.timeline.map((step, index) => (
                    <li key={`${step.status}-${index}`} className="flex gap-2.5 text-xs">
                      <span className="mt-1 size-2 shrink-0 rounded-full bg-secondary" />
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
            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-4 text-muted">
                {detailOrder.status === "pending" &&
                  detailOrder.paymentStatus !== "paid" &&
                  detailOrder.paymentMethod !== "cod" &&
                  "Waiting for the buyer to complete payment before this order can be confirmed."}
                {detailOrder.status === "pending" &&
                  (detailOrder.paymentStatus === "paid" || detailOrder.paymentMethod === "cod") &&
                  (detailOrder.paymentMethod === "cod"
                    ? "Cash on Delivery order placed. Confirm this order to start fulfilment and collect payment on delivery."
                    : "Payment received. Confirm this order to start fulfilment.")}
                {detailOrder.status === "confirmed" &&
                  (detailOrder.paymentStatus === "paid" || detailOrder.paymentMethod === "cod") &&
                  (detailOrder.paymentMethod === "cod"
                    ? "Order confirmed. Mark as shipped when handed to the courier and collect payment on delivery."
                    : "Order confirmed. Mark as shipped when handed to the courier.")}
                {detailOrder.status === "shipped" &&
                  "Order shipped. Mark as delivered once the buyer receives it."}
                {(detailOrder.status === "delivered" ||
                  ["cancelled", "refunded"].includes(detailOrder.status)) &&
                  "No further status action is needed for this order."}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                {detailOrder.status === "pending" && (
                  <Button
                    variant="secondary"
                    onClick={() => updateStatus(detailOrder, "confirmed")}
                    disabled={
                      busyId === detailOrder._id ||
                      (detailOrder.paymentStatus !== "paid" && detailOrder.paymentMethod !== "cod")
                    }
                  >
                    <CheckCircle2 /> {busyId === detailOrder._id ? "Updating..." : "Confirm Order"}
                  </Button>
                )}
                {detailOrder.status === "confirmed" && (
                  <Button
                    variant="secondary"
                    onClick={() => updateStatus(detailOrder, "shipped")}
                    disabled={
                      busyId === detailOrder._id ||
                      (detailOrder.paymentStatus !== "paid" && detailOrder.paymentMethod !== "cod")
                    }
                  >
                    <Truck /> {busyId === detailOrder._id ? "Updating..." : "Mark as Shipped"}
                  </Button>
                )}
                {detailOrder.status === "shipped" && (
                  <Button
                    variant="secondary"
                    onClick={() => updateStatus(detailOrder, "delivered")}
                    disabled={busyId === detailOrder._id}
                  >
                    <CheckCircle2 /> {busyId === detailOrder._id ? "Updating..." : "Mark as Delivered"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => setDetailOrder(null)}
                  disabled={busyId === detailOrder._id}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
