"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, uploadImage } from "@/lib/api";
import type { Category, Listing } from "@/lib/types";
import { CONDITION_LABELS } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function SellerEditListingView({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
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
      const [catRes, listingRes] = await Promise.all([
        apiFetch<{ categories: Category[] }>("/api/categories"),
        apiFetch<{ listing: Listing }>(
          `/api/seller/listings/${encodeURIComponent(listingId)}`,
          { auth: true }
        ),
      ]);
      setCategories(catRes.categories || []);
      const listing = listingRes.listing;
      setTitle(listing.title || "");
      setDescription(listing.description || "");
      setCategoryId(
        typeof listing.categoryId === "object" && listing.categoryId
          ? listing.categoryId._id
          : String(listing.categoryId || "")
      );
      setCondition(listing.condition || "used");
      setPrice(String(listing.price ?? ""));
      setLocation(listing.location || "");
      setImages([...(listing.images || [])]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load listing");
    } finally {
      setLoading(false);
    }
  }, [listingId]);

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
        uploaded.push(await uploadImage(file));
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
      await apiFetch(`/api/listings/${encodeURIComponent(listingId)}`, {
        method: "PUT",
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
      toast.success("Listing updated and sent for admin approval");
      router.push("/dashboard/seller/listings");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update listing");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/seller/listings"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
        >
          <ArrowLeft className="size-4" /> Back to My Listings
        </Link>
        <ErrorState message={loadError} onRetry={() => setRefreshKey((k) => k + 1)} />
      </div>
    );
  }

  return (
    <div>
      <Link
        href="/dashboard/seller/listings"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:underline"
      >
        <ArrowLeft className="size-3.5" /> Back to My Listings
      </Link>
      <div className="mt-2 flex items-center gap-2">
        <span className="grid size-10 place-items-center rounded-2xl bg-secondary/10 text-secondary">
          <Pencil className="size-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">Edit Listing</h1>
        </div>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Update listing details and images. Saved changes return the listing to pending status until an
        administrator approves them. Listings with active confirmed orders cannot be edited.
      </p>

      <form onSubmit={submit} className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]" noValidate>
        <div className="space-y-5">
          <Card className="space-y-4 p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Listing information</h2>
            <div>
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. iPhone 13 Pro 256GB"
                maxLength={120}
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={6}
                maxLength={4000}
                required
              />
              <p className="mt-1.5 text-xs text-muted">{description.length}/4000 characters</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="edit-category">Category</Label>
                <Select
                  id="edit-category"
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
                <Label htmlFor="edit-condition">Condition</Label>
                <Select
                  id="edit-condition"
                  value={condition}
                  onChange={(event) => setCondition(event.target.value)}
                  required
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
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-location">Location</Label>
                <Input
                  id="edit-location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="e.g. Dhanmondi, Dhaka"
                  maxLength={100}
                  required
                />
              </div>
            </div>
          </Card>
        </div>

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
                  <div
                    key={`${image}-${index}`}
                    className="group relative overflow-hidden rounded-xl border border-border bg-surface-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image}
                      alt={`Product image ${index + 1}`}
                      className="aspect-square w-full object-cover"
                    />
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
            {error && (
              <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {error}
              </p>
            )}
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="w-full"
              disabled={submitting || uploading}
            >
              {submitting ? <Loader2 className="animate-spin" /> : <Pencil />}
              {submitting ? "Saving changes..." : "Save Changes for Approval"}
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
      </form>
    </div>
  );
}
