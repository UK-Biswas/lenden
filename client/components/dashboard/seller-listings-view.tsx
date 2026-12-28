"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Eye,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, uploadImage } from "@/lib/api";
import type { Category, Listing, SubscriptionStatus, User } from "@/lib/types";
import { CONDITION_LABELS, formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

type Mode = "all" | "manage";

const STATUS_FILTERS = ["all", "approved", "pending", "deactivated", "rejected", "sold", "removed"];

export default function SellerListingsView({ mode }: { mode: Mode }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [toggleId, setToggleId] = useState<string | null>(null);

  const [editing, setEditing] = useState<Listing | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editCondition, setEditCondition] = useState("used");
  const [editPrice, setEditPrice] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editUploading, setEditUploading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await apiFetch<{ user: User }>("/api/users/me", { auth: true });
      if (me.user.role !== "seller" || me.user.sellerStatus !== "approved") {
        setPendingApproval(true);
        setListings([]);
        setSubscription(null);
        return;
      }
      setPendingApproval(false);
      const [listingRes, categoryRes, subscriptionRes] = await Promise.all([
        apiFetch<{ items: Listing[] }>("/api/seller/listings", { auth: true }),
        apiFetch<{ categories: Category[] }>("/api/categories"),
        apiFetch<SubscriptionStatus>("/api/seller/subscription", { auth: true }),
      ]);
      setListings(listingRes.items || []);
      setCategories(categoryRes.categories || []);
      setSubscription(subscriptionRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your listings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return listings.filter((item) => {
      if (statusFilter === "deactivated") {
        if (!(item.status === "approved" || item.status === "active") || item.isActive !== false) {
          return false;
        }
      } else if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (!term) return true;
      return (
        item.title.toLowerCase().includes(term) ||
        item.location.toLowerCase().includes(term) ||
        item._id.toLowerCase().includes(term)
      );
    });
  }, [listings, statusFilter, search]);

  async function toggleListingActive(listing: Listing) {
    const nextActive = listing.isActive === false;
    setToggleId(listing._id);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/seller/listings/${listing._id}/${nextActive ? "activate" : "deactivate"}`,
        { method: "PATCH", auth: true }
      );
      toast.success(
        res.message ||
          (nextActive ? "Listing activated and visible to buyers" : "Listing deactivated and saved")
      );
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : nextActive
            ? "Could not activate listing"
            : "Could not deactivate listing"
      );
    } finally {
      setToggleId(null);
    }
  }

  function openEdit(listing: Listing) {
    setEditing(listing);
    setEditTitle(listing.title);
    setEditDescription(listing.description);
    setEditCategory(
      typeof listing.categoryId === "object" && listing.categoryId
        ? listing.categoryId._id
        : String(listing.categoryId || "")
    );
    setEditCondition(listing.condition);
    setEditPrice(String(listing.price));
    setEditLocation(listing.location);
    setEditImages([...(listing.images || [])]);
    setEditImageUrl("");
    setEditError("");
  }

  async function handleEditFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (editImages.length + files.length > 6) {
      toast.error("A listing can have at most 6 images");
      return;
    }
    setEditUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
          toast.error(`${file.name}: only JPG, PNG, WEBP or GIF images are allowed`);
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`${file.name}: image must be 5MB or smaller`);
          continue;
        }
        uploaded.push(await uploadImage(file));
      }
      if (uploaded.length) {
        setEditImages((prev) => [...prev, ...uploaded].slice(0, 6));
        toast.success(`${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setEditUploading(false);
    }
  }

  function addEditImageUrl() {
    const url = editImageUrl.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      toast.error("Enter a valid image URL");
      return;
    }
    if (editImages.length >= 6) {
      toast.error("A listing can have at most 6 images");
      return;
    }
    if (editImages.includes(url)) {
      toast.error("That image is already added");
      return;
    }
    setEditImages((prev) => [...prev, url]);
    setEditImageUrl("");
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setEditError("");
    if (editTitle.trim().length < 3) {
      setEditError("Title must be at least 3 characters.");
      return;
    }
    if (editDescription.trim().length < 10) {
      setEditError("Description must be at least 10 characters.");
      return;
    }
    const numericPrice = Number(editPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setEditError("Enter a valid price greater than 0.");
      return;
    }
    if (editLocation.trim().length < 2) {
      setEditError("Location is required.");
      return;
    }
    if (editImages.length === 0) {
      setEditError("Add at least one image.");
      return;
    }
    setEditSaving(true);
    try {
      await apiFetch(`/api/listings/${editing._id}`, {
        method: "PUT",
        auth: true,
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDescription.trim(),
          categoryId: editCategory,
          condition: editCondition,
          price: numericPrice,
          location: editLocation.trim(),
          images: editImages,
        }),
      });
      toast.success("Listing updated and sent for admin approval");
      setEditing(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Could not update listing");
    } finally {
      setEditSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/listings/${deleteTarget._id}`, {
        method: "DELETE",
        auth: true,
      });
      toast.success(res.message || "Listing deleted");
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete listing");
    } finally {
      setDeleting(false);
    }
  }

  const title = mode === "manage" ? "Manage Listings" : "My Products";
  const description =
    mode === "manage"
      ? "Edit, resubmit or remove your listings. Edited listings return to pending admin review."
      : "All products you have submitted to Bechedaw, with their live moderation and sales status.";

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (pendingApproval) {
    return (
      <div>
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title}</h1>
        </div>
        <Card className="p-6 sm:p-8">
          <span className="grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-600">
            <ShieldAlert className="size-6" />
          </span>
          <h2 className="mt-4 text-xl font-bold tracking-tight text-primary">
            Approval required to manage products
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Your seller account is still pending approval. Complete your verification so an admin can
            approve your account and unlock product publishing.
          </p>
          <Link href="/become-seller" className="mt-5 inline-block">
            <Button variant="secondary">Complete Verification</Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title}</h1>
        </div>
        <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
      </div>
    );
  }

  const freeLimit = subscription?.freeListingLimit ?? 5;
  const activeCount = subscription?.activeListings ?? 0;
  const inactiveCount = subscription?.inactiveListings ?? 0;
  const pendingCount = Math.max(0, (subscription?.publishedListings ?? activeCount) - activeCount);
  const premiumActive = Boolean(subscription?.premiumActive);
  const atActiveLimit = Boolean(subscription) && !premiumActive && activeCount >= freeLimit;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
            <RefreshCw /> Refresh
          </Button>
          <Link href="/dashboard/seller/listings/create">
            <Button variant="secondary">
              <Plus /> Add Product
            </Button>
          </Link>
        </div>
      </div>

      {subscription && (
        <div
          className={`mt-5 flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between ${
            premiumActive
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : atActiveLimit
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-border bg-white text-foreground"
          }`}
        >
          <p className="flex items-start gap-2.5">
            <span
              className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl ${
                premiumActive
                  ? "bg-emerald-100 text-emerald-700"
                  : atActiveLimit
                    ? "bg-amber-100 text-amber-700"
                    : "bg-secondary/10 text-secondary"
              }`}
            >
              {premiumActive ? <Sparkles className="size-4" /> : <Store className="size-4" />}
            </span>
            <span className="leading-6">
              {premiumActive ? (
                <>
                  <strong className="font-semibold">Premium plan active.</strong> You can keep{" "}
                  <strong>{activeCount}</strong> active listing{activeCount === 1 ? "" : "s"} live —
                  unlimited on Premium.
                </>
              ) : (
                <>
                  <strong className="font-semibold">Free plan:</strong>{" "}
                  <strong>{activeCount}</strong> of {freeLimit} active listing slots used
                  {pendingCount > 0 ? ` · ${pendingCount} pending approval` : ""}
                  {inactiveCount > 0 ? ` · ${inactiveCount} deactivated` : ""}.
                  {atActiveLimit
                    ? " Deactivate a listing or upgrade to Premium to activate another listing."
                    : " Deactivated listings stay saved and can be activated again."}
                </>
              )}
            </span>
          </p>
          <Link href="/dashboard/seller/subscription" className="shrink-0">
            <Button variant={atActiveLimit ? "secondary" : "outline"} size="sm">
              <Sparkles /> {premiumActive ? "Manage Subscription" : "Upgrade to Premium"}
            </Button>
          </Link>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your listings by title, location or ID"
            className="pl-9"
            aria-label="Search your listings"
          />
        </div>
        <div className="sm:w-48">
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter listings by status"
          >
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {status === "all"
                  ? "All statuses"
                  : status === "deactivated"
                    ? "Deactivated"
                    : titleCase(status)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-5">
        {visible.length === 0 ? (
          <EmptyState
            icon={<Store className="size-6" />}
            title={listings.length === 0 ? "You have not added any products yet" : "No listings match this view"}
            description={
              listings.length === 0
                ? "Create your first listing. An administrator will review it before it goes live on the marketplace."
                : "Try clearing the search or choosing another status filter."
            }
            action={
              listings.length === 0 ? (
                <Link href="/dashboard/seller/listings/create">
                  <Button variant="secondary">
                    <Plus /> Add Product
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                >
                  Clear Filters
                </Button>
              )
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((listing) => {
              const liveStatus = listing.status === "approved" || listing.status === "active";
              const deactivated = liveStatus && listing.isActive === false;
              const toggleBusy = toggleId === listing._id;
              return (
                <Card key={listing._id} className="overflow-hidden">
                  <div className="relative aspect-[16/10] bg-surface-2">
                    {listing.images?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={listing.images[0]}
                        alt={listing.title}
                        className={`size-full object-cover ${deactivated ? "opacity-60" : ""}`}
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-xs text-muted">No image</div>
                    )}
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      {deactivated ? (
                        <Badge variant="warning">
                          <PowerOff className="size-3" /> Deactivated
                        </Badge>
                      ) : (
                        <Badge variant={statusTone(listing.status)}>{titleCase(listing.status)}</Badge>
                      )}
                      {listing.isFeatured && <Badge>Featured</Badge>}
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-sm font-semibold leading-snug text-primary line-clamp-2">
                      {listing.title}
                    </p>
                    <p className="mt-1.5 text-lg font-bold text-primary">{formatBDT(listing.price)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span>{CONDITION_LABELS[listing.condition] || listing.condition}</span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3" /> {listing.views} views
                      </span>
                      <span>{formatDate(listing.createdAt)}</span>
                    </div>
                    {deactivated && (
                      <p className="mt-2.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] leading-4 text-amber-800">
                        Hidden from buyers and saved. Activate it again whenever you have a free slot or
                        Premium.
                      </p>
                    )}
                    {listing.status === "rejected" && (
                      <p className="mt-2.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] leading-4 text-red-700">
                        Rejected by admin. Edit the details and resubmit for review.
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {((listing.status === "approved" && !deactivated) ||
                        listing.status === "sold") && (
                        <Link href={`/listings/${listing._id}`}>
                          <Button variant="outline" size="sm">
                            <Eye /> View
                          </Button>
                        </Link>
                      )}
                      {liveStatus && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleListingActive(listing)}
                          disabled={toggleBusy}
                        >
                          {toggleBusy ? (
                            <Loader2 className="animate-spin" />
                          ) : deactivated ? (
                            <Power />
                          ) : (
                            <PowerOff />
                          )}
                          {deactivated ? "Activate" : "Deactivate"}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => openEdit(listing)}>
                        <Pencil /> Edit
                      </Button>
                      {mode === "manage" && (
                        <Button
                          variant="destructive-outline"
                          size="sm"
                          onClick={() => setDeleteTarget(listing)}
                        >
                          <Trash2 /> Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => !editSaving && !editUploading && setEditing(null)}
        title="Edit listing"
        description="Your changes will be reviewed by an admin before the listing returns to the marketplace."
        className="max-w-2xl"
      >
        <form onSubmit={saveEdit} className="space-y-4">
          <div>
            <Label htmlFor="edit-title">Title</Label>
            <Input
              id="edit-title"
              value={editTitle}
              onChange={(event) => setEditTitle(event.target.value)}
              maxLength={120}
              required
            />
          </div>
          <div>
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              rows={4}
              maxLength={4000}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-category">Category</Label>
              <Select
                id="edit-category"
                value={editCategory}
                onChange={(event) => setEditCategory(event.target.value)}
                required
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-condition">Condition</Label>
              <Select
                id="edit-condition"
                value={editCondition}
                onChange={(event) => setEditCondition(event.target.value)}
              >
                {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-price">Price (BDT)</Label>
              <Input
                id="edit-price"
                type="number"
                min="1"
                step="0.01"
                value={editPrice}
                onChange={(event) => setEditPrice(event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-location">Location</Label>
              <Input
                id="edit-location"
                value={editLocation}
                onChange={(event) => setEditLocation(event.target.value)}
                maxLength={100}
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label>Images</Label>
              <span className="text-xs text-muted">{editImages.length}/6</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {editImages.map((image, index) => (
                <div
                  key={`${image}-${index}`}
                  className="relative size-20 overflow-hidden rounded-xl border border-border bg-surface-2"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt={`Image ${index + 1}`} className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() => setEditImages((prev) => prev.filter((_, i) => i !== index))}
                    className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-white/95 text-red-500 shadow cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
              {editImages.length < 6 && (
                <label className="flex size-20 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 text-secondary transition hover:border-accent hover:bg-surface-2/60">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    className="hidden"
                    onChange={handleEditFiles}
                    disabled={editUploading}
                  />
                  {editUploading ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <>
                      <ImagePlus className="size-5" />
                      <span className="mt-1 text-[10px] font-semibold">Upload</span>
                    </>
                  )}
                </label>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <Input
                value={editImageUrl}
                onChange={(event) => setEditImageUrl(event.target.value)}
                placeholder="Or paste an image URL"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addEditImageUrl();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={addEditImageUrl}>
                Add
              </Button>
            </div>
          </div>

          {editError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {editError}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={editSaving || editUploading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={editSaving || editUploading}>
              {editSaving ? "Saving..." : "Save & Resubmit"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete this listing?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from the marketplace. If it has order history, the listing is archived instead of deleted so orders remain intact.`
            : ""
        }
        confirmLabel="Delete Listing"
        danger
        loading={deleting}
      />
    </div>
  );
}
