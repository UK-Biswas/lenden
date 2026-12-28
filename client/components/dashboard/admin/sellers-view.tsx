"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  Eye,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, buildQuery } from "@/lib/api";
import type { Listing, Order, SellerApplication, User } from "@/lib/types";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminSeller extends User {
  totalListings?: number;
  paidOrders?: number;
  revenue?: number;
}

interface SellerDetail {
  seller: User;
  listings: Listing[];
  sales: Order[];
  stats: { totalSales: number; paidSales: number; revenue: number };
}

type PendingDecision =
  | { kind: "application"; id: string; status: "approved" | "rejected"; name: string }
  | { kind: "seller"; id: string; status: "approved" | "rejected"; name: string };

type SellerAction = {
  type: "suspend" | "reactivate" | "ban" | "unban";
  seller: AdminSeller;
};

const STATUS_FILTERS = ["pending", "all", "approved", "suspended", "rejected"];

export default function AdminSellersView() {
  const [applications, setApplications] = useState<SellerApplication[]>([]);
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [status, setStatus] = useState("pending");
  const [tab, setTab] = useState<"applications" | "sellers">("applications");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [pending, setPending] = useState<PendingDecision | null>(null);
  const [working, setWorking] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<SellerDetail | null>(null);

  const [sellerAction, setSellerAction] = useState<SellerAction | null>(null);
  const [actionWorking, setActionWorking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ sellers: AdminSeller[]; applications: SellerApplication[] }>(
        `/api/admin/sellers${buildQuery({ status })}`,
        { auth: true }
      );
      setApplications(res.applications || []);
      setSellers(res.sellers || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load seller requests");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  async function confirmDecision() {
    if (!pending) return;
    setWorking(true);
    try {
      const path =
        pending.kind === "application"
          ? `/api/admin/sellers/applications/${pending.id}`
          : `/api/admin/sellers/${pending.id}/decision`;
      const res = await apiFetch<{ message: string }>(path, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ status: pending.status }),
      });
      toast.success(res.message || `Request ${pending.status}`);
      setPending(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update seller request");
    } finally {
      setWorking(false);
    }
  }

  async function openDetail(id: string) {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await apiFetch<SellerDetail>(`/api/admin/sellers/${id}`, { auth: true });
      setDetail(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load seller details");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function confirmSellerAction() {
    if (!sellerAction) return;
    setActionWorking(true);
    try {
      const { type, seller } = sellerAction;
      let res: { message: string };
      if (type === "ban" || type === "unban") {
        res = await apiFetch<{ message: string }>(`/api/admin/users/${seller._id}/ban`, {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ isBanned: type === "ban" }),
        });
      } else {
        res = await apiFetch<{ message: string }>(`/api/admin/sellers/${seller._id}/suspend`, {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ suspended: type === "suspend" }),
        });
      }
      toast.success(res.message || "Seller account updated");
      setSellerAction(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update seller account");
    } finally {
      setActionWorking(false);
    }
  }

  const pendingApplications = applications.filter((item) => item.status === "pending").length;
  const pendingSellers = sellers.filter((item) => item.sellerStatus === "pending").length;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Seller Requests
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Review business verification applications and approve or reject new seller accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filter seller requests by status"
              className="flex h-10 w-full appearance-none rounded-xl border border-border bg-white px-3 text-sm text-foreground shadow-xs focus-visible:border-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            >
              {STATUS_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {value === "all" ? "All statuses" : titleCase(value)}
                </option>
              ))}
            </select>
          </div>
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            <RefreshCw /> Refresh
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-border bg-white p-1.5">
        <button
          type="button"
          onClick={() => setTab("applications")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === "applications"
              ? "bg-primary text-white"
              : "text-muted hover:bg-surface hover:text-foreground"
          }`}
        >
          <FileText className="size-4" /> Applications
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              tab === "applications" ? "bg-white/15 text-white" : "bg-surface-2 text-secondary"
            }`}
          >
            {applications.length}
          </span>
          {pendingApplications > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
              {pendingApplications} pending
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("sellers")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === "sellers"
              ? "bg-primary text-white"
              : "text-muted hover:bg-surface hover:text-foreground"
          }`}
        >
          <Users className="size-4" /> Seller Accounts
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              tab === "sellers" ? "bg-white/15 text-white" : "bg-surface-2 text-secondary"
            }`}
          >
            {sellers.length}
          </span>
          {pendingSellers > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
              {pendingSellers} pending
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="mt-5 space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-5">
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : tab === "applications" ? (
        <div className="mt-5 space-y-4">
          {applications.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-6" />}
              title="No seller applications found"
              description={
                status === "pending"
                  ? "There are no pending business verification applications in the queue."
                  : "No applications match the selected status filter."
              }
              action={
                status !== "all" ? (
                  <Button variant="outline" onClick={() => setStatus("all")}>
                    Show All Statuses
                  </Button>
                ) : undefined
              }
            />
          ) : (
            applications.map((application) => (
              <Card key={application._id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="size-3.5" /> Application {application._id}
                    </span>
                    <span className="hidden text-border sm:inline">•</span>
                    <span>{formatDate(application.createdAt, true)}</span>
                  </div>
                  <Badge variant={statusTone(application.status)}>
                    {titleCase(application.status)}
                  </Badge>
                </div>
                <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1.3fr_0.7fr]">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-primary">
                      {application.businessName}
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                      Applicant:{" "}
                      <span className="font-semibold text-foreground">
                        {application.user?.name || "Unknown user"}
                      </span>{" "}
                      · {application.user?.email || "No email"}
                    </p>
                    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted">
                      {application.businessDescription}
                    </p>
                    <a
                      href={application.nidOrDocument}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:underline"
                    >
                      <Eye className="size-3.5" /> View verification document
                    </a>
                  </div>
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface/50 p-4">
                    <div className="space-y-1.5 text-xs">
                      <p>
                        <span className="text-muted">Account role:</span>{" "}
                        <span className="font-semibold text-foreground">
                          {application.user?.role === "user"
                            ? "Buyer"
                            : titleCase(application.user?.role || "user")}
                        </span>
                      </p>
                      <p>
                        <span className="text-muted">Seller status:</span>{" "}
                        <span className="font-semibold text-foreground">
                          {titleCase(application.user?.sellerStatus || "None")}
                        </span>
                      </p>
                      {application.reviewedAt && (
                        <p>
                          <span className="text-muted">Reviewed:</span>{" "}
                          <span className="font-semibold text-foreground">
                            {formatDate(application.reviewedAt, true)}
                          </span>
                        </p>
                      )}
                    </div>
                    {application.status === "pending" ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setPending({
                              kind: "application",
                              id: application._id,
                              status: "approved",
                              name: application.businessName,
                            })
                          }
                        >
                          <CheckCircle2 /> Approve
                        </Button>
                        <Button
                          variant="destructive-outline"
                          size="sm"
                          onClick={() =>
                            setPending({
                              kind: "application",
                              id: application._id,
                              status: "rejected",
                              name: application.businessName,
                            })
                          }
                        >
                          <XCircle /> Reject
                        </Button>
                      </div>
                    ) : (
                      <p className="text-center text-[11px] text-muted">This application has been reviewed.</p>
                    )}
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : (
        <Card className="mt-5 overflow-hidden">
          {sellers.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Store className="size-6" />}
                title="No seller accounts found"
                description="No registered seller accounts match the selected status filter."
                action={
                  status !== "all" ? (
                    <Button variant="outline" onClick={() => setStatus("all")}>
                      Show All Statuses
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-3">Seller</th>
                    <th className="px-5 py-3">Business</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Listings</th>
                    <th className="px-5 py-3">Paid orders</th>
                    <th className="px-5 py-3">Revenue</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sellers.map((seller) => (
                    <tr key={seller._id} className="hover:bg-surface/40">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-primary">{seller.name}</p>
                        <p className="text-xs text-muted">{seller.email}</p>
                      </td>
                      <td className="max-w-[180px] px-5 py-3.5">
                        <p className="truncate text-xs font-medium text-foreground">
                          {seller.businessName || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={statusTone(seller.sellerStatus || "pending")}>
                          {titleCase(seller.sellerStatus || "Pending")}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted">{seller.totalListings ?? 0}</td>
                      <td className="px-5 py-3.5 text-xs text-muted">{seller.paidOrders ?? 0}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold text-primary">
                        {formatBDT(seller.revenue ?? 0)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => openDetail(seller._id)}>
                            <Eye /> Details
                          </Button>
                          {seller.sellerStatus === "pending" && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setPending({
                                    kind: "seller",
                                    id: seller._id,
                                    status: "approved",
                                    name: seller.businessName || seller.name,
                                  })
                                }
                              >
                                <BadgeCheck /> Approve
                              </Button>
                              <Button
                                variant="destructive-outline"
                                size="sm"
                                onClick={() =>
                                  setPending({
                                    kind: "seller",
                                    id: seller._id,
                                    status: "rejected",
                                    name: seller.businessName || seller.name,
                                  })
                                }
                              >
                                <XCircle /> Reject
                              </Button>
                            </>
                          )}
                          {seller.sellerStatus === "approved" && (
                            <>
                              <Button
                                variant="destructive-outline"
                                size="sm"
                                onClick={() => setSellerAction({ type: "suspend", seller })}
                              >
                                <ShieldAlert /> Suspend
                              </Button>
                              <Button
                                variant="destructive-outline"
                                size="sm"
                                onClick={() =>
                                  setSellerAction({
                                    type: seller.isBanned ? "unban" : "ban",
                                    seller,
                                  })
                                }
                              >
                                {seller.isBanned ? (
                                  <>
                                    <ShieldCheck /> Unban
                                  </>
                                ) : (
                                  <>
                                    <Ban /> Ban
                                  </>
                                )}
                              </Button>
                            </>
                          )}
                          {seller.sellerStatus === "suspended" && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setSellerAction({ type: "reactivate", seller })}
                              >
                                <BadgeCheck /> Reactivate
                              </Button>
                              <Button
                                variant="destructive-outline"
                                size="sm"
                                onClick={() =>
                                  setSellerAction({
                                    type: seller.isBanned ? "unban" : "ban",
                                    seller,
                                  })
                                }
                              >
                                {seller.isBanned ? (
                                  <>
                                    <ShieldCheck /> Unban
                                  </>
                                ) : (
                                  <>
                                    <Ban /> Ban
                                  </>
                                )}
                              </Button>
                            </>
                          )}
                          {seller.sellerStatus !== "approved" &&
                            seller.sellerStatus !== "suspended" &&
                            seller.isBanned && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSellerAction({ type: "unban", seller })}
                              >
                                <ShieldCheck /> Unban
                              </Button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => !working && setPending(null)}
        onConfirm={confirmDecision}
        title={
          pending
            ? `${pending.status === "approved" ? "Approve" : "Reject"} ${pending.kind === "application" ? "application" : "seller account"}?`
            : ""
        }
        description={
          pending
            ? pending.status === "approved"
              ? `${pending.name} will be granted approved seller access and can publish listings on Bechedaw.com.`
              : `${pending.name} will not receive seller access. If they are a pending seller account, their role will be returned to buyer.`
            : ""
        }
        confirmLabel={pending?.status === "approved" ? "Approve" : "Reject"}
        danger={pending?.status === "rejected"}
        loading={working}
      />

      <ConfirmDialog
        open={Boolean(sellerAction)}
        onClose={() => !actionWorking && setSellerAction(null)}
        onConfirm={confirmSellerAction}
        title={
          sellerAction
            ? sellerAction.type === "suspend"
              ? `Suspend ${sellerAction.seller.businessName || sellerAction.seller.name}?`
              : sellerAction.type === "reactivate"
                ? `Reactivate ${sellerAction.seller.businessName || sellerAction.seller.name}?`
                : sellerAction.type === "ban"
                  ? `Ban ${sellerAction.seller.businessName || sellerAction.seller.name}?`
                  : `Unban ${sellerAction.seller.businessName || sellerAction.seller.name}?`
            : ""
        }
        description={
          sellerAction
            ? sellerAction.type === "suspend"
              ? "The seller will lose dashboard access and all of their listings will be hidden from the marketplace until reactivated."
              : sellerAction.type === "reactivate"
                ? "The seller will regain approved seller access and their listings will become visible in the marketplace again."
                : sellerAction.type === "ban"
                  ? "The seller will be blocked from signing in and all of their listings will be hidden from the marketplace."
                  : "The seller will be able to sign in and use their account again."
            : ""
        }
        confirmLabel={
          sellerAction
            ? sellerAction.type === "suspend"
              ? "Suspend Seller"
              : sellerAction.type === "reactivate"
                ? "Reactivate Seller"
                : sellerAction.type === "ban"
                  ? "Ban Seller"
                  : "Unban Seller"
            : ""
        }
        danger={sellerAction?.type === "suspend" || sellerAction?.type === "ban"}
        loading={actionWorking}
      />

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Seller details"
        description={detail?.seller?.email || "Loading seller account..."}
        className="max-w-2xl"
      >
        {detailLoading || !detail ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-surface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-primary">
                    {detail.seller.businessName || detail.seller.name}
                  </p>
                  <p className="text-xs text-muted">{detail.seller.email}</p>
                </div>
                <Badge variant={statusTone(detail.seller.sellerStatus || "pending")}>
                  {titleCase(detail.seller.sellerStatus || "Pending")}
                </Badge>
              </div>
              {detail.seller.businessDescription && (
                <p className="mt-3 text-xs leading-5 text-muted">{detail.seller.businessDescription}</p>
              )}
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center text-xs">
                <div>
                  <p className="text-base font-bold text-primary">{detail.stats.totalSales}</p>
                  <p className="text-muted">Total orders</p>
                </div>
                <div>
                  <p className="text-base font-bold text-primary">{detail.stats.paidSales}</p>
                  <p className="text-muted">Paid orders</p>
                </div>
                <div>
                  <p className="text-base font-bold text-primary">{formatBDT(detail.stats.revenue)}</p>
                  <p className="text-muted">Revenue</p>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Listings ({detail.listings.length})
              </p>
              {detail.listings.length === 0 ? (
                <p className="mt-2 text-sm text-muted">This seller has not created any listings yet.</p>
              ) : (
                <div className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">
                  {detail.listings.slice(0, 8).map((listing) => (
                    <div
                      key={listing._id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-foreground">{listing.title}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold text-primary">{formatBDT(listing.price)}</span>
                        <Badge variant={statusTone(listing.status)}>{titleCase(listing.status)}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Recent orders ({detail.sales.length})
              </p>
              {detail.sales.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No orders have been placed on this seller&apos;s listings.</p>
              ) : (
                <div className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">
                  {detail.sales.slice(0, 8).map((order) => (
                    <div
                      key={order._id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-foreground">
                        {order.snapshot?.title || "Order item"}
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold text-primary">{formatBDT(order.amount)}</span>
                        <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setDetailOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
