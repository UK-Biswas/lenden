"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, buildQuery } from "@/lib/api";
import type { PagedResponse } from "@/lib/admin-types";
import type { Category, Listing } from "@/lib/types";
import { CONDITION_LABELS, formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/dashboard/pagination";

const STATUS_FILTERS = ["all", "pending", "approved", "rejected", "sold", "removed"];
const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "price_asc", label: "Price: low to high" },
];

type ModerationStatus = "approved" | "rejected";

export default function AdminProductsView() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [listingRes, categoryRes] = await Promise.all([
        apiFetch<PagedResponse<Listing>>(
          `/api/admin/listings${buildQuery({
            q: query,
            status,
            category,
            sort,
            page,
            limit: 10,
          })}`,
          { auth: true }
        ),
        apiFetch<{ categories: Category[] }>("/api/categories/all", { auth: true }),
      ]);
      setListings(listingRes.items || []);
      setMeta({ page: listingRes.page || 1, pages: listingRes.pages || 1, total: listingRes.total || 0 });
      setCategories(categoryRes.categories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load listings");
    } finally {
      setLoading(false);
    }
  }, [query, status, category, sort, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
  }

  async function moderate(listing: Listing, nextStatus: ModerationStatus) {
    setBusyId(listing._id);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/listings/${listing._id}/status`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(res.message || `Listing ${nextStatus}`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not moderate listing");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleFeatured(listing: Listing) {
    setBusyId(listing._id);
    try {
      const next = !listing.isFeatured;
      const res = await apiFetch<{ message: string }>(`/api/admin/listings/${listing._id}/feature`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ isFeatured: next }),
      });
      toast.success(res.message || (next ? "Listing featured" : "Listing removed from featured"));
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update featured status");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/listings/${deleteTarget._id}`, {
        method: "DELETE",
        auth: true,
      });
      toast.success(res.message || "Listing removed");
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete listing");
    } finally {
      setDeleting(false);
    }
  }

  function clearFilters() {
    setSearchInput("");
    setQuery("");
    setStatus("all");
    setCategory("");
    setSort("newest");
    setPage(1);
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Manage Products
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Review pending submissions, approve or reject listings, toggle featured placement and remove
            inappropriate products.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <Card className="mt-6 p-4">
        <form onSubmit={applySearch} className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by title, description or location"
              className="pl-9"
              aria-label="Search listings"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:w-auto lg:grid-cols-3">
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              {STATUS_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {value === "all" ? "All statuses" : titleCase(value)}
                </option>
              ))}
            </Select>
            <Select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </Select>
            <Select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
              aria-label="Sort listings"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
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
        ) : listings.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Package className="size-6" />}
              title="No listings found"
              description="No products match the current search, status, category or sort filters."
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
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Seller</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Price</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Submitted</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {listings.map((listing) => {
                    const isBusy = busyId === listing._id;
                    const categoryName =
                      typeof listing.categoryId === "object" && listing.categoryId
                        ? listing.categoryId.name
                        : listing.category?.name || "Uncategorized";
                    const sellerName =
                      listing.seller?.businessName || listing.seller?.name || "Seller";
                    return (
                      <tr key={listing._id} className="align-top hover:bg-surface/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-start gap-3">
                            <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                              {listing.images?.[0] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={listing.images[0]}
                                  alt={listing.title}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <div className="grid size-full place-items-center text-muted">
                                  <Package className="size-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 max-w-[240px]">
                              <p className="truncate font-semibold text-primary">{listing.title}</p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                                <span>{CONDITION_LABELS[listing.condition] || listing.condition}</span>
                                <span>·</span>
                                <span>{listing.location}</span>
                              </p>
                              {listing.isFeatured && (
                                <Badge className="mt-1.5" variant="accent">
                                  <Star className="size-3" /> Featured
                                </Badge>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="max-w-[150px] truncate text-xs font-medium text-foreground">
                            {sellerName}
                          </p>
                          <p className="max-w-[150px] truncate text-[11px] text-muted">
                            {listing.seller?.email || "—"}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-muted">{categoryName}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-primary">
                          {formatBDT(listing.price)}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge variant={statusTone(listing.status)}>{titleCase(listing.status)}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                          {formatDate(listing.createdAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {listing.status === "pending" && (
                              <>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => moderate(listing, "approved")}
                                >
                                  <CheckCircle2 /> Approve
                                </Button>
                                <Button
                                  variant="destructive-outline"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => moderate(listing, "rejected")}
                                >
                                  <XCircle /> Reject
                                </Button>
                              </>
                            )}
                            {(listing.status === "approved" || listing.status === "sold") && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => moderate(listing, "rejected")}
                              >
                                <ShieldAlert /> Reject
                              </Button>
                            )}
                            {listing.status === "rejected" && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => moderate(listing, "approved")}
                              >
                                <CheckCircle2 /> Approve
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => toggleFeatured(listing)}
                            >
                              <Star /> {listing.isFeatured ? "Unfeature" : "Feature"}
                            </Button>
                            {listing.status === "approved" && (
                              <Link href={`/listings/${listing._id}`} target="_blank">
                                <Button variant="outline" size="sm">
                                  <Eye /> View
                                </Button>
                              </Link>
                            )}
                            <Button
                              variant="destructive-outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(listing)}
                            >
                              <Trash2 /> Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Remove this listing?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from the marketplace. Listings with order history are archived instead of deleted so financial records are preserved.`
            : ""
        }
        confirmLabel="Remove Listing"
        danger
        loading={deleting}
      />
    </div>
  );
}
