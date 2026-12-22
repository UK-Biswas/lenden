"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Eye,
  ListOrdered,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, buildQuery } from "@/lib/api";
import type { PagedResponse } from "@/lib/admin-types";
import type { Order } from "@/lib/types";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/dashboard/pagination";

const ORDER_FILTERS = ["all", "pending", "confirmed", "shipped", "delivered", "cancelled", "refunded"];
const PAYMENT_FILTERS = ["all", "unpaid", "paid", "failed", "refunded"];

type OrderAction = { type: "refund" | "cancel" | "delivered"; order: Order };

export default function AdminOrdersView() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<Order | null>(null);

  const [action, setAction] = useState<OrderAction | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<PagedResponse<Order>>(
        `/api/admin/orders${buildQuery({
          q: query,
          status,
          paymentStatus,
          from,
          to,
          page,
          limit: 10,
        })}`,
        { auth: true }
      );
      setOrders(res.items || []);
      setMeta({ page: res.page || 1, pages: res.pages || 1, total: res.total || 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load orders");
    } finally {
      setLoading(false);
    }
  }, [query, status, paymentStatus, from, to, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
  }

  function clearFilters() {
    setSearchInput("");
    setQuery("");
    setStatus("all");
    setPaymentStatus("all");
    setFrom("");
    setTo("");
    setPage(1);
  }

  async function openDetail(id: string) {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await apiFetch<{ order: Order }>(`/api/admin/orders/${id}`, { auth: true });
      setDetail(res.order);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load order details");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function runAction() {
    if (!action) return;
    setWorking(true);
    try {
      let res: { message?: string; order?: Order };
      if (action.type === "refund") {
        res = await apiFetch<{ message: string; order: Order }>(
          `/api/admin/orders/${action.order._id}/refund`,
          { method: "POST", auth: true }
        );
      } else {
        const nextStatus = action.type === "cancel" ? "cancelled" : "delivered";
        res = await apiFetch<{ message: string; order: Order }>(
          `/api/orders/${action.order._id}/status`,
          {
            method: "PATCH",
            auth: true,
            body: JSON.stringify({ status: nextStatus }),
          }
        );
      }
      toast.success(res.message || "Order updated");
      if (detailOpen && res.order) setDetail(res.order);
      setAction(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">Orders</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Manage every purchase request, inspect delivery timelines and process refunds for paid orders.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <Card className="mt-6 p-4">
        <form onSubmit={applySearch} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by order ID, buyer, seller or item title"
                className="pl-9"
                aria-label="Search orders"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:w-auto">
              <Select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter orders by status"
              >
                {ORDER_FILTERS.map((value) => (
                  <option key={value} value={value}>
                    {value === "all" ? "All order statuses" : titleCase(value)}
                  </option>
                ))}
              </Select>
              <Select
                value={paymentStatus}
                onChange={(event) => {
                  setPaymentStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter orders by payment status"
              >
                {PAYMENT_FILTERS.map((value) => (
                  <option key={value} value={value}>
                    {value === "all" ? "All payment statuses" : `Payment: ${titleCase(value)}`}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="orders-from" className="text-xs font-medium text-muted">
                From
              </label>
              <Input
                id="orders-from"
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
                className="sm:w-44"
              />
              <label htmlFor="orders-to" className="text-xs font-medium text-muted">
                To
              </label>
              <Input
                id="orders-to"
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
                className="sm:w-44"
              />
            </div>
            <Button type="button" variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mt-5 overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<ListOrdered className="size-6" />}
              title="No orders found"
              description="No orders match the current search, status, payment status or date filters."
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Clear Filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-sm">
                <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Buyer</th>
                    <th className="px-5 py-3">Seller</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((order) => (
                    <tr key={order._id} className="align-top hover:bg-surface/40">
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-[11px] font-semibold text-primary">
                          #{order._id.slice(-8)}
                        </p>
                        <p className="mt-1 whitespace-nowrap text-[11px] text-muted">
                          {formatDate(order.createdAt, true)}
                        </p>
                      </td>
                      <td className="max-w-[220px] px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="size-10 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                            {order.snapshot?.images?.[0] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={order.snapshot.images[0]}
                                alt={order.snapshot.title || "Order item"}
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="grid size-full place-items-center text-muted">
                                <Package className="size-4" />
                              </div>
                            )}
                          </div>
                          <p className="truncate text-xs font-semibold text-foreground">
                            {order.snapshot?.title || "Order item"}
                          </p>
                        </div>
                      </td>
                      <td className="max-w-[150px] px-5 py-3.5">
                        <p className="truncate text-xs font-medium text-foreground">
                          {order.buyer?.name || "Buyer"}
                        </p>
                        <p className="truncate text-[11px] text-muted">{order.buyer?.email || "—"}</p>
                      </td>
                      <td className="max-w-[150px] px-5 py-3.5">
                        <p className="truncate text-xs font-medium text-foreground">
                          {order.seller?.businessName || order.seller?.name || "Seller"}
                        </p>
                        <p className="truncate text-[11px] text-muted">{order.seller?.email || "—"}</p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-primary">
                        {formatBDT(order.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={statusTone(order.paymentStatus)}>
                          {titleCase(order.paymentStatus)}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => openDetail(order._id)}>
                            <Eye /> Details
                          </Button>
                          {order.paymentStatus === "paid" && (
                            <Button
                              variant="destructive-outline"
                              size="sm"
                              onClick={() => setAction({ type: "refund", order })}
                            >
                              <RotateCcw /> Refund
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={meta.page}
              pages={meta.pages}
              total={meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Order details"
        description={detail ? `Order ${detail._id}` : "Loading order..."}
        className="max-w-2xl"
      >
        {detailLoading || !detail ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusTone(detail.status)}>{titleCase(detail.status)}</Badge>
              <Badge variant={statusTone(detail.paymentStatus)}>
                Payment: {titleCase(detail.paymentStatus)}
              </Badge>
              <span className="text-sm font-bold text-primary">{formatBDT(detail.amount)}</span>
            </div>

            <div className="rounded-xl border border-border bg-surface/60 p-4">
              <div className="flex items-start gap-3">
                <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                  {detail.snapshot?.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={detail.snapshot.images[0]}
                      alt={detail.snapshot.title || "Order item"}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="grid size-full place-items-center text-muted">
                      <Package className="size-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-primary">{detail.snapshot?.title || "Order item"}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {detail.snapshot?.condition ? titleCase(detail.snapshot.condition) : ""}
                    {detail.snapshot?.location ? ` · ${detail.snapshot.location}` : ""}
                  </p>
                  <div className="mt-2 grid gap-1 text-xs text-muted sm:grid-cols-2">
                    <p className="flex items-center gap-1.5">
                      <UserIcon className="size-3.5 shrink-0" />
                      <span className="truncate">
                        <span className="font-semibold text-foreground">Buyer:</span>{" "}
                        {detail.buyer?.name || "Buyer"}
                        {detail.buyer?.email ? ` (${detail.buyer.email})` : ""}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <UserIcon className="size-3.5 shrink-0" />
                      <span className="truncate">
                        <span className="font-semibold text-foreground">Seller:</span>{" "}
                        {detail.seller?.businessName || detail.seller?.name || "Seller"}
                        {detail.seller?.email ? ` (${detail.seller.email})` : ""}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="size-3.5 shrink-0" />
                      {formatDate(detail.createdAt, true)}
                    </p>
                    <p className="flex items-center gap-1.5 sm:col-span-2">
                      <MapPin className="size-3.5 shrink-0" />
                      <span className="truncate">
                        <span className="font-semibold text-foreground">Ship to:</span>{" "}
                        {detail.shippingAddress}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {detail.timeline && detail.timeline.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Timeline</p>
                <ol className="mt-2 space-y-2.5">
                  {detail.timeline.map((step, index) => (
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

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              {detail.status === "shipped" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setAction({ type: "delivered", order: detail })}
                >
                  <CheckCircle2 /> Mark Delivered
                </Button>
              )}
              {detail.status === "pending" && detail.paymentStatus !== "paid" && (
                <Button
                  variant="destructive-outline"
                  size="sm"
                  onClick={() => setAction({ type: "cancel", order: detail })}
                >
                  <XCircle /> Cancel Order
                </Button>
              )}
              {detail.paymentStatus === "paid" && (
                <Button
                  variant="destructive-outline"
                  size="sm"
                  onClick={() => setAction({ type: "refund", order: detail })}
                >
                  <RotateCcw /> Refund Order
                </Button>
              )}
              <Button variant="outline" onClick={() => setDetailOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(action)}
        onClose={() => !working && setAction(null)}
        onConfirm={runAction}
        title={
          action?.type === "refund"
            ? "Refund this order?"
            : action?.type === "cancel"
              ? "Cancel this order?"
              : "Mark order as delivered?"
        }
        description={
          !action
            ? ""
            : action.type === "refund"
              ? `Order ${action.order._id.slice(-8)} will be marked refunded, its payment record updated and the listing returned to the marketplace. This is a status update for the verified transaction.`
              : action.type === "cancel"
                ? `Order ${action.order._id.slice(-8)} is unpaid and pending. Cancelling it releases the listing reservation.`
                : `Order ${action.order._id.slice(-8)} will be marked as delivered, allowing the buyer to leave a verified review.`
        }
        confirmLabel={
          action?.type === "refund"
            ? "Process Refund"
            : action?.type === "cancel"
              ? "Cancel Order"
              : "Mark Delivered"
        }
        danger={action?.type !== "delivered"}
        loading={working}
      />
    </div>
  );
}
