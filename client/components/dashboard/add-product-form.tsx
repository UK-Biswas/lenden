"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, ImagePlus, Loader2, PackagePlus, ShieldAlert, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, uploadImage } from "@/lib/api";
import type { Category, SubscriptionStatus, User } from "@/lib/types";
import { CONDITION_LABELS, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/states";

export default function AddProductForm() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [sellerStatus, setSellerStatus] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [condition, setCondition] = useState("used");
  const [price, setPrice] = useState("");
  const [location, setLocation] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [catRes, meRes] = await Promise.all([
        apiFetch<{ categories: Category[] }>("/api/categories"),
        apiFetch<{ user: User }>("/api/users/me", { auth: true }),
      ]);
      setCategories(catRes.categories || []);
      setSellerStatus(meRes.user.sellerStatus || null);
      setLocation((prev) => prev || meRes.user.address || "");
      if (meRes.user.role === "seller" && meRes.user.sellerStatus === "approved") {
        const subscriptionRes = await apiFetch<SubscriptionStatus>("/api/seller/subscription", {
          auth: true,
        });
        setSubscription(subscriptionRes);
      } else {
        setSubscription(null);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load product form");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  function addImageUrl(url: string) {
    const trimmed = url.trim();
    if (!/^https?:\/\/\S+$/i.test(trimmed)) {
      toast.error("Enter a valid image URL starting with http:// or https://");
      return;
    }
    if (images.length >= 6) {
      toast.error("You can add up to 6 images");
      return;
    }
    if (images.includes(trimmed)) {
      toast.error("That image is already added");
      return;
    }
    setImages((prev) => [...prev, trimmed]);
    setImageUrl("");
  }

  async function handleFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (images.length + files.length > 6) {
      toast.error("A listing can have at most 6 images");
      return;
    }
    setUploading(true);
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
        const url = await uploadImage(file);
        uploaded.push(url);
      }
      if (uploaded.length) {
        setImages((prev) => [...prev, ...uploaded].slice(0, 6));
        toast.success(`${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (title.trim().length < 3) {
      setError("Title must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }
    if (!categoryId) {
      setError("Please select a category.");
      return;
    }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError("Enter a valid price greater than 0.");
      return;
    }
    if (location.trim().length < 2) {
      setError("Please enter the item location.");
      return;
    }
    if (images.length === 0) {
      setError("Add at least one product image.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch("/api/listings", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          categoryId,
          condition,
          price: numericPrice,
          location: location.trim(),
          images,
        }),
      });
      toast.success("Listing submitted for admin approval");
      router.push("/dashboard/seller/listings");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit listing");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-56 animate-pulse rounded-xl bg-surface-2" />
        <Card className="space-y-4 p-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 w-full animate-pulse rounded-xl bg-surface-2" />
          ))}
        </Card>
      </div>
    );
  }

  if (loadError) {
    return <ErrorState message={loadError} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const notApproved = sellerStatus !== "approved";
  const premiumActive = Boolean(subscription?.premiumActive);
  const quotaBlocked = Boolean(subscription && !subscription.canPublish);

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">Add Product</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Create a new listing. After you submit, an administrator must approve it before it appears
          publicly in the marketplace.
        </p>
      </div>

      {notApproved && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            Your seller account is awaiting admin approval. You can prepare this form, but submissions
            will be rejected until your account is approved.
          </p>
          <Link href="/become-seller" className="shrink-0">
            <Button variant="outline" size="sm">Complete Verification</Button>
          </Link>
        </div>
      )}

      {!notApproved && subscription && (
        <div
          className={`mb-5 flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between ${
            quotaBlocked
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : premiumActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-border bg-surface text-foreground"
          }`}
        >
          <p className="flex items-start gap-2">
            {premiumActive ? (
              <Sparkles className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : quotaBlocked ? (
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            ) : (
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-secondary" />
            )}
            <span>
              {premiumActive ? (
                <>
                  <strong className="font-semibold">Premium plan active.</strong> You can keep
                  unlimited active listings
                  {subscription.premiumUntil ? ` until ${formatDate(subscription.premiumUntil)}` : ""}.
                </>
              ) : quotaBlocked ? (
                <>
                  <strong className="font-semibold">Free listing limit reached.</strong> You have{" "}
                  {subscription.publishedListings} of {subscription.freeListingLimit} free listing
                  slots in use. Deactivate a listing from Manage Listings or upgrade to Premium to
                  submit another listing.
                </>
              ) : (
                <>
                  <strong className="font-semibold">Free plan:</strong>{" "}
                  {subscription.publishedListings} of {subscription.freeListingLimit} listing slots
                  used — {subscription.remainingFree} free listing slot
                  {subscription.remainingFree === 1 ? "" : "s"} remaining. Deactivated listings stay
                  saved and do not use a slot.
                </>
              )}
            </span>
          </p>
          {!premiumActive && (
            <Link href="/dashboard/seller/subscription" className="shrink-0">
              <Button variant={quotaBlocked ? "secondary" : "outline"} size="sm">
                <Sparkles /> Upgrade to Premium
              </Button>
            </Link>
          )}
        </div>
      )}

      <form onSubmit={submit}>
        <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr] xl:items-start">
          <Card className="space-y-5 p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Product information</h2>
            <div>
              <Label htmlFor="product-title">Product title</Label>
              <Input
                id="product-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Complete Organic Chemistry Textbook"
                maxLength={120}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="product-category">Category</Label>
                <Select
                  id="product-category"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  required
                >
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="product-condition">Condition</Label>
                <Select
                  id="product-condition"
                  value={condition}
                  onChange={(event) => setCondition(event.target.value)}
                >
                  {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="product-price">Price (BDT)</Label>
                <Input
                  id="product-price"
                  type="number"
                  min="1"
                  step="0.01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="e.g. 1200"
                  required
                />
              </div>
              <div>
                <Label htmlFor="product-location">Location</Label>
                <Input
                  id="product-location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="e.g. Dhanmondi, Dhaka"
                  maxLength={100}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="product-description">Description</Label>
              <Textarea
                id="product-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe the item's condition, features, age, accessories and reason for selling."
                rows={6}
                maxLength={4000}
                required
              />
              <p className="mt-1.5 text-xs text-muted">
                {description.length}/4000 characters — minimum 10 characters.
              </p>
            </div>
          </Card>

          <div className="space-y-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-primary">Product images</h2>
                <span className="text-xs text-muted">{images.length}/6</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Add up to 6 images. The first image will be used as the cover photo. JPG, PNG, WEBP or
                GIF up to 5MB each.
              </p>

              <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/60 px-4 py-7 text-center transition hover:border-accent hover:bg-surface-2/50">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={handleFiles}
                  disabled={uploading || images.length >= 6}
                />
                {uploading ? (
                  <>
                    <Loader2 className="size-6 animate-spin text-secondary" />
                    <span className="mt-2 text-sm font-medium text-muted">Uploading images...</span>
                  </>
                ) : (
                  <>
                    <span className="grid size-10 place-items-center rounded-xl bg-white text-secondary shadow-sm">
                      <ImagePlus className="size-5" />
                    </span>
                    <span className="mt-2 text-sm font-semibold text-primary">
                      {images.length >= 6 ? "Image limit reached" : "Click to upload images"}
                    </span>
                    <span className="mt-1 text-xs text-muted">Uploaded securely through ImgBB</span>
                  </>
                )}
              </label>

              <div className="mt-4 flex gap-2">
                <Input
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  placeholder="Or paste an image URL"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addImageUrl(imageUrl);
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={() => addImageUrl(imageUrl)}>
                  Add
                </Button>
              </div>

              {images.length > 0 ? (
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {images.map((image, index) => (
                    <div key={`${image}-${index}`} className="group relative overflow-hidden rounded-xl border border-border bg-surface-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image} alt={`Product image ${index + 1}`} className="aspect-square w-full object-cover" />
                      {index === 0 && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-primary/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove image ${index + 1}`}
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== index))}
                        className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-white/95 text-red-500 shadow-sm transition hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                  No images added yet.
                </p>
              )}
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="text-base font-semibold text-primary">Before you submit</h2>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-muted">
                <li>• Use clear, real photos of the actual item.</li>
                <li>• Set a fair price — buyers compare across listings.</li>
                <li>• New and edited listings go back to <strong className="text-foreground">pending</strong> until an admin approves them.</li>
                <li>• Listings with active confirmed orders cannot be edited or deleted.</li>
                <li>• The free plan includes up to 5 active listings (pending approvals reserve a slot). Deactivate a listing in Manage Listings to free a slot; Premium unlocks unlimited active listings.</li>
              </ul>
              {error && (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  {error}
                </p>
              )}
              {quotaBlocked && (
                <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                  All 5 free listing slots are in use. Deactivate a listing from{" "}
                  <Link href="/dashboard/seller/manage" className="font-semibold underline">
                    Manage Listings
                  </Link>{" "}
                  or{" "}
                  <Link href="/dashboard/seller/subscription" className="font-semibold underline">
                    upgrade to Premium
                  </Link>{" "}
                  on the Subscription page to submit another product.
                </p>
              )}
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="mt-5 w-full"
                disabled={submitting || uploading || notApproved || quotaBlocked}
              >
                {submitting ? <Loader2 className="animate-spin" /> : <PackagePlus />}
                {submitting ? "Submitting listing..." : "Submit Listing for Approval"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full"
                onClick={() => router.push("/dashboard/seller/listings")}
                disabled={submitting}
              >
                Cancel
              </Button>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
