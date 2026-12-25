"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, buildQuery } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import type { PagedResponse } from "@/lib/admin-types";
import type { Listing, Order, User } from "@/lib/types";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/dashboard/pagination";

interface AdminUserRow extends Omit<User, "image"> {
  orderCount?: number;
  image?: string | null;
}

type PendingAction =
  | { type: "ban"; user: AdminUserRow }
  | { type: "unban"; user: AdminUserRow }
  | { type: "promote"; user: AdminUserRow };

interface UserDetailResponse {
  user: AdminUserRow;
  orders: Order[];
  listings: Listing[];
}

export default function AdminUsersView() {
  const { data: session } = authClient.useSession();
  const currentUserId = (session?.user as { id?: string } | undefined)?.id;

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [role, setRole] = useState("all");
  const [page, setPage] = useState(1);

  const [pending, setPending] = useState<PendingAction | null>(null);
  const [working, setWorking] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<UserDetailResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<PagedResponse<AdminUserRow>>(
        `/api/admin/users${buildQuery({ q: query, role: role === "all" ? "" : role, page, limit: 10 })}`,
        { auth: true }
      );
      setUsers(res.items || []);
      setMeta({ page: res.page || 1, pages: res.pages || 1, total: res.total || 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users");
    } finally {
      setLoading(false);
    }
  }, [query, role, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
  }

  async function confirmAction() {
    if (!pending) return;
    setWorking(true);
    try {
      if (pending.type === "promote") {
        const res = await apiFetch<{ message: string }>(`/api/admin/users/${pending.user._id}/promote`, {
          method: "PATCH",
          auth: true,
        });
        toast.success(res.message || "User promoted to seller");
      } else {
        const isBanned = pending.type === "ban";
        const res = await apiFetch<{ message: string }>(`/api/admin/users/${pending.user._id}/ban`, {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ isBanned }),
        });
        toast.success(res.message || (isBanned ? "User banned" : "User unbanned"));
      }
      setPending(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setWorking(false);
    }
  }

  async function openDetail(user: AdminUserRow) {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await apiFetch<UserDetailResponse>(`/api/admin/users/${user._id}`, { auth: true });
      setDetail(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load user details");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Manage Users
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Search accounts, ban or unban users and promote buyers to approved sellers.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <form
        onSubmit={applySearch}
        className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name or email"
            className="pl-9"
            aria-label="Search users"
          />
        </div>
        <div className="sm:w-44">
          <Select
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
          >
            <option value="all">All roles</option>
            <option value="user">Buyers</option>
            <option value="seller">Sellers</option>
            <option value="admin">Admins</option>
          </Select>
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <Card className="mt-5 overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
          </div>
        ) : users.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Users className="size-6" />}
              title="No users found"
              description="No accounts match the current search and role filter."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    setQuery("");
                    setRole("all");
                    setPage(1);
                  }}
                >
                  Clear Filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Seller status</th>
                    <th className="px-5 py-3">Orders</th>
                    <th className="px-5 py-3">Joined</th>
                    <th className="px-5 py-3">Account</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((user) => {
                    const isAdmin = user.role === "admin";
                    const isSelf = currentUserId && String(user.id || user._id) === currentUserId;
                    const avatar = user.profileImage || user.image;
                    return (
                      <tr key={user._id} className="hover:bg-surface/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {avatar ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={avatar} alt={user.name} className="size-9 rounded-xl object-cover" />
                            ) : (
                              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-xs font-bold text-white">
                                {(user.name || "U").slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-primary">{user.name}</p>
                              <p className="truncate text-xs text-muted">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge variant={isAdmin ? "default" : user.role === "seller" ? "secondary" : "accent"}>
                            {user.role === "user" ? "Buyer" : titleCase(user.role)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          {user.role === "seller" ? (
                            <Badge
                              variant={
                                user.sellerStatus === "approved"
                                  ? "success"
                                  : user.sellerStatus === "rejected"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {titleCase(user.sellerStatus || "Pending")}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-muted">{user.orderCount ?? 0}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          {user.isBanned ? (
                            <Badge variant="danger">
                              <Ban className="size-3" /> Banned
                            </Badge>
                          ) : (
                            <Badge variant="success">
                              <CheckCircle2 className="size-3" /> Active
                            </Badge>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={() => openDetail(user)}>
                              <Eye /> Details
                            </Button>
                            {!isAdmin && user.role !== "seller" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPending({ type: "promote", user })}
                              >
                                <UserCheck /> Promote
                              </Button>
                            )}
                            {!isAdmin && !isSelf && (
                              <Button
                                variant={user.isBanned ? "outline" : "destructive-outline"}
                                size="sm"
                                onClick={() =>
                                  setPending({ type: user.isBanned ? "unban" : "ban", user })
                                }
                              >
                                {user.isBanned ? (
                                  <>
                                    <ShieldCheck /> Unban
                                  </>
                                ) : (
                                  <>
                                    <Ban /> Ban
                                  </>
                                )}
                              </Button>
                            )}
                            {isAdmin && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                                <ShieldAlert className="size-3.5" /> Protected
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} pages={meta.pages} total={meta.total} onPageChange={setPage} />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => !working && setPending(null)}
        onConfirm={confirmAction}
        title={
          pending?.type === "promote"
            ? "Promote user to approved seller?"
            : pending?.type === "ban"
              ? "Ban this user?"
              : "Unban this user?"
        }
        description={
          pending?.type === "promote"
            ? `${pending.user.name} will immediately receive the seller role with approved status and can start submitting listings.`
            : pending?.type === "ban"
              ? `${pending?.user.name} will be blocked from signing in to dashboards and from authenticated marketplace actions until unbanned.`
              : `${pending?.user.name} will regain access to their account and marketplace actions.`
        }
        confirmLabel={
          pending?.type === "promote" ? "Promote to Seller" : pending?.type === "ban" ? "Ban User" : "Unban User"
        }
        danger={pending?.type === "ban"}
        loading={working}
      />

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="User details"
        description={detail?.user?.email || "Loading user account..."}
        className="max-w-2xl"
      >
        {detailLoading || !detail ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-surface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {detail.user.profileImage || detail.user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={detail.user.profileImage || detail.user.image || ""}
                      alt={detail.user.name}
                      className="size-11 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-xs font-bold text-white">
                      {(detail.user.name || "U").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <p className="text-base font-bold text-primary">{detail.user.name}</p>
                    <p className="text-xs text-muted">{detail.user.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge
                    variant={
                      detail.user.role === "admin"
                        ? "default"
                        : detail.user.role === "seller"
                          ? "secondary"
                          : "accent"
                    }
                  >
                    {detail.user.role === "user" ? "Buyer" : titleCase(detail.user.role)}
                  </Badge>
                  {detail.user.role === "seller" && (
                    <Badge
                      variant={
                        detail.user.sellerStatus === "approved"
                          ? "success"
                          : detail.user.sellerStatus === "rejected"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {titleCase(detail.user.sellerStatus || "pending")}
                    </Badge>
                  )}
                  <Badge variant={detail.user.isBanned ? "danger" : "success"}>
                    {detail.user.isBanned ? "Banned" : "Active"}
                  </Badge>
                </div>
              </div>
              <div className="mt-3 grid gap-2 border-t border-border pt-3 text-xs text-muted sm:grid-cols-3">
                <p>
                  <span className="font-semibold text-foreground">Joined:</span>{" "}
                  {detail.user.createdAt ? formatDate(detail.user.createdAt, true) : "Unknown"}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Orders placed:</span>{" "}
                  {detail.orders.length}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Listings:</span>{" "}
                  {detail.listings.length}
                </p>
                {detail.user.phone && (
                  <p>
                    <span className="font-semibold text-foreground">Phone:</span> {detail.user.phone}
                  </p>
                )}
                {detail.user.businessName && (
                  <p>
                    <span className="font-semibold text-foreground">Business:</span>{" "}
                    {detail.user.businessName}
                  </p>
                )}
                {detail.user.address && (
                  <p className="sm:col-span-2">
                    <span className="font-semibold text-foreground">Address:</span>{" "}
                    {detail.user.address}
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Orders ({detail.orders.length})
              </p>
              {detail.orders.length === 0 ? (
                <p className="mt-2 text-sm text-muted">
                  This user has not placed any orders yet.
                </p>
              ) : (
                <div className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">
                  {detail.orders.slice(0, 8).map((order) => (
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

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Listings ({detail.listings.length})
              </p>
              {detail.listings.length === 0 ? (
                <p className="mt-2 text-sm text-muted">
                  This user has not created any listings.
                </p>
              ) : (
                <div className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">
                  {detail.listings.slice(0, 8).map((listing) => (
                    <div
                      key={listing._id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-foreground">{listing.title}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold text-primary">
                          {formatBDT(listing.price)}
                        </span>
                        <Badge variant={statusTone(listing.status)}>{titleCase(listing.status)}</Badge>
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
