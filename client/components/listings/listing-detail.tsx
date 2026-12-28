"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Eye,
  Heart,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import type { Listing, Review } from "@/lib/types";
import { CONDITION_LABELS, formatBDT, formatDate } from "@/lib/format";
import { ListingCard, ListingGridSkeleton } from "@/components/listing-card";
import { EmptyState, ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

interface SessionUserShape {
  id?: string;
  _id?: string;
  address?: string | null;
  phone?: string | null;
  name?: string | null;
}

function isValidPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return /^[0-9+\-\s()]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i < Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-border"}
        />
      ))}
    </span>
  );
}

export default function ListingDetail({ id }: { id: string }) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as SessionUserShape | undefined;

  const [listing, setListing] = useState<Listing | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [sellerRating, setSellerRating] = useState(0);
  const [related, setRelated] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeImage, setActiveImage] = useState(0);

  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const [orderOpen, setOrderOpen] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [orderError, setOrderError] = useState("");

  const loadListing = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ listing: Listing }>(`/api/listings/${id}`);
      const item = res.listing;
      setListing(item);
      setActiveImage(0);

      const categoryId =
        typeof item.categoryId === "object" && item.categoryId
          ? item.categoryId._id
          : String(item.categoryId || "");

      setRelatedLoading(true);
      Promise.allSettled([
        apiFetch<{ items: Review[]; rating: number }>(`/api/reviews/seller/${item.sellerId}`),
        categoryId
          ? apiFetch<{ items: Listing[] }>(
              `/api/listings?category=${categoryId}&limit=4&sort=newest`
            )
          : Promise.resolve({ items: [] as Listing[] }),
      ]).then(([reviewRes, relatedRes]) => {
        if (reviewRes.status === "fulfilled") {
          setReviews(reviewRes.value.items || []);
          setSellerRating(reviewRes.value.rating || 0);
        }
        if (relatedRes.status === "fulfilled") {
          setRelated(
            (relatedRes.value.items || []).filter((entry) => entry._id !== item._id).slice(0, 3)
          );
        }
        setRelatedLoading(false);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load listing");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    Promise.resolve().then(loadListing);
  }, [loadListing, refreshKey]);

  useEffect(() => {
    if (!session) {
      Promise.resolve().then(() => setWishlisted(false));
      return;
    }
    let active = true;
    apiFetch<{ items: Listing[] }>("/api/users/wishlist", { auth: true })
      .then((res) => {
        if (active) setWishlisted((res.items || []).some((entry) => entry._id === id));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session, id]);

  useEffect(() => {
    if (!orderOpen) return;
    let active = true;
    Promise.resolve().then(() => {
      setShippingAddress(user?.address || "");
      setShippingPhone(user?.phone || "");
      setOrderError("");
    });
    apiFetch<{ user: { address?: string; phone?: string } }>("/api/users/me", { auth: true })
      .then(({ user: profile }) => {
        if (!active) return;
        if (profile.address) setShippingAddress((prev) => prev || profile.address || "");
        if (profile.phone) setShippingPhone((prev) => prev || profile.phone || "");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [orderOpen, user?.address, user?.phone]);

  const categoryName = useMemo(() => {
    if (!listing) return "";
    if (typeof listing.categoryId === "object" && listing.categoryId) return listing.categoryId.name;
    return listing.category?.name || "";
  }, [listing]);

  const categoryId = listing
    ? typeof listing.categoryId === "object" && listing.categoryId
      ? listing.categoryId._id
      : String(listing.categoryId || "")
    : "";

  const isOwner = Boolean(
    listing && user && String(user.id || user._id) === String(listing.sellerId)
  );

  async function toggleWishlist() {
    if (!session) {
      toast.info("Please log in to save items to your wishlist");
      router.push(`/login?redirect=/listings/${id}`);
      return;
    }
    setWishlistLoading(true);
    try {
      const res = await apiFetch<{ added: boolean; message: string }>(
        `/api/users/wishlist/${id}`,
        { method: "POST", auth: true }
      );
      setWishlisted(res.added);
      toast.success(res.added ? "Added to wishlist" : "Removed from wishlist");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Wishlist update failed");
    } finally {
      setWishlistLoading(false);
    }
  }

  function startPurchase() {
    if (!session) {
      toast.info("Please log in to place a purchase request");
      router.push(`/login?redirect=/listings/${id}`);
      return;
    }
    setOrderOpen(true);
  }

  async function submitOrder(event: React.FormEvent) {
    event.preventDefault();
    if (shippingAddress.trim().length < 10) {
      setOrderError("Please enter a complete shipping address (at least 10 characters).");
      return;
    }
    if (!isValidPhone(shippingPhone.trim())) {
      setOrderError("Please enter a valid mobile number (7 to 15 digits).");
      return;
    }
    setOrdering(true);
    setOrderError("");
    try {
      const res = await apiFetch<{ order: { _id: string }; existing?: boolean }>("/api/orders", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          listingId: id,
          shippingAddress: shippingAddress.trim(),
          shippingPhone: shippingPhone.trim(),
        }),
      });
      toast.success(
        res.existing ? "You already have a pending order — continuing to checkout" : "Purchase request created"
      );
      setOrderOpen(false);
      router.push(`/checkout/${res.order._id}`);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setOrdering(false);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-10">
        <Skeleton className="h-4 w-28" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
            <div className="mt-3 grid grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-xl" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-9 w-4/5" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="container-page py-16">
        <ErrorState
          message={error || "This listing could not be found."}
          onRetry={() => setRefreshKey((k) => k + 1)}
        />
        <div className="mt-6 text-center">
          <Link href="/listings">
            <Button variant="outline">Back to Browse Listings</Button>
          </Link>
        </div>
      </div>
    );
  }

  const seller = listing.seller;
  const sellerName = seller?.businessName || seller?.name || "Bechedaw Seller";
  const sellerInitials = sellerName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href="/listings"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-secondary"
      >
        <ArrowLeft className="size-4" /> Back to listings
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        <div>
          <div className="overflow-hidden rounded-2xl border border-border bg-surface-2">
            {listing.images?.[activeImage] || listing.images?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={listing.images[activeImage] || listing.images[0]}
                alt={listing.title}
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="grid aspect-[4/3] w-full place-items-center text-muted">
                No image available
              </div>
            )}
          </div>
          {listing.images?.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6">
              {listing.images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  className={`overflow-hidden rounded-xl border-2 bg-surface-2 transition cursor-pointer ${
                    index === activeImage ? "border-secondary" : "border-transparent hover:border-accent/60"
                  }`}
                  aria-label={`View image ${index + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="" className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <Card className="mt-6 p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Description</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-foreground/85">
              {listing.description}
            </p>
            <div className="mt-6 grid gap-3 border-t border-border pt-5 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2 text-muted">
                <Tag className="size-4 text-secondary" />
                <span>
                  Category:{" "}
                  <Link
                    href={categoryId ? `/categories/${categoryId}` : "/categories"}
                    className="font-semibold text-primary hover:text-secondary hover:underline"
                  >
                    {categoryName || "Uncategorized"}
                  </Link>
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted">
                <PackageCheck className="size-4 text-secondary" />
                <span>
                  Condition:{" "}
                  <strong className="font-semibold text-primary">
                    {CONDITION_LABELS[listing.condition] || listing.condition}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted">
                <Eye className="size-4 text-secondary" />
                <span>{listing.views} views</span>
              </div>
              <div className="flex items-center gap-2 text-muted">
                <Calendar className="size-4 text-secondary" />
                <span>Listed {formatDate(listing.createdAt)}</span>
              </div>
            </div>
          </Card>

          <Card className="mt-5 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-primary">Seller reviews</h2>
              {reviews.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Stars rating={sellerRating} />
                  <span className="font-semibold text-primary">{sellerRating.toFixed(1)}</span>
                  <span>({reviews.length})</span>
                </div>
              )}
            </div>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No reviews yet. Reviews can only be submitted after a delivered purchase.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.slice(0, 4).map((review) => (
                  <div key={review._id} className="rounded-xl border border-border bg-surface/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {review.reviewer?.name || "Bechedaw buyer"}
                      </p>
                      <Stars rating={review.rating} size={12} />
                    </div>
                    <p className="mt-2 text-sm leading-6 text-foreground/80">{review.comment}</p>
                    <p className="mt-2 text-[11px] text-muted">{formatDate(review.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap gap-2">
              <Badge variant="accent">{CONDITION_LABELS[listing.condition] || listing.condition}</Badge>
              {listing.isFeatured && <Badge>Featured</Badge>}
              {categoryName && <Badge variant="secondary">{categoryName}</Badge>}
            </div>
            <h1 className="mt-3 text-2xl font-bold leading-snug tracking-tight text-primary">
              {listing.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 text-secondary" /> {listing.location}
              </span>
              {sellerRating > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  {sellerRating.toFixed(1)} seller rating
                </span>
              )}
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-primary">
              {formatBDT(listing.price)}
            </p>

            {isOwner ? (
              <div className="mt-5 rounded-xl border border-secondary/25 bg-surface-2 p-4 text-sm text-secondary">
                This is your own listing. Manage it from the seller dashboard.
              </div>
            ) : (
              <div className="mt-5 grid gap-2.5">
                <Button size="lg" variant="secondary" onClick={startPurchase}>
                  <ShoppingBag /> Buy Now
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={toggleWishlist}
                  disabled={wishlistLoading}
                >
                  <Heart className={wishlisted ? "fill-red-500 text-red-500" : ""} />
                  {wishlisted ? "Saved in Wishlist" : "Add to Wishlist"}
                </Button>
              </div>
            )}

            <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface p-3 text-xs leading-5 text-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-secondary" />
              You will choose Cash on Delivery or online payment with Stripe on the secure checkout
              page. Online payments are only marked paid after backend verification.
            </p>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              {seller?.profileImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={seller.profileImage}
                  alt={sellerName}
                  className="size-12 rounded-2xl object-cover"
                />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-sm font-bold text-white">
                  {sellerInitials || "LS"}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-primary">{sellerName}</p>
                <p className="mt-0.5 text-xs text-muted">
                  Member since {formatDate(seller?.createdAt)}
                </p>
              </div>
            </div>
            {seller?.businessDescription && (
              <p className="mt-3 text-sm leading-6 text-muted">{seller.businessDescription}</p>
            )}
            <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-xs text-muted">
              <Store className="size-4 text-secondary" />
              Approved Bechedaw seller
            </div>
          </Card>
        </aside>
      </div>

      <section className="mt-14">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Keep exploring</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-primary sm:text-2xl">
              Similar listings
            </h2>
          </div>
          {categoryId && (
            <Link
              href={`/categories/${categoryId}`}
              className="text-sm font-semibold text-secondary hover:underline"
            >
              View category
            </Link>
          )}
        </div>
        <div className="mt-5">
          {relatedLoading ? (
            <ListingGridSkeleton count={3} />
          ) : related.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ListingCard key={item._id} listing={item} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No similar listings right now"
              description="Check back later or browse other categories for more pre-owned items."
              action={
                <Link href="/listings">
                  <Button variant="outline">Browse All Listings</Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      <Modal
        open={orderOpen}
        onClose={() => !ordering && setOrderOpen(false)}
        title="Buy Now - confirm shipping details"
        description="Confirm your shipping address and mobile number. Choose Cash on Delivery or online Stripe payment on the checkout page."
      >
        <form onSubmit={submitOrder} className="space-y-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">{listing.title}</p>
                <p className="mt-1 text-xs text-muted">
                  {CONDITION_LABELS[listing.condition] || listing.condition} · {listing.location}
                </p>
              </div>
              <p className="shrink-0 text-lg font-bold text-primary">{formatBDT(listing.price)}</p>
            </div>
          </div>
          <div>
            <Label htmlFor="order-address">Shipping address</Label>
            <Textarea
              id="order-address"
              value={shippingAddress}
              onChange={(event) => setShippingAddress(event.target.value)}
              placeholder="House, road, area, city, postal code"
              rows={4}
              required
            />
            <p className="mt-1.5 text-xs text-muted">
              You can update this address later while the order is still awaiting payment.
            </p>
          </div>
          <div>
            <Label htmlFor="order-phone">Mobile number</Label>
            <Input
              id="order-phone"
              type="tel"
              inputMode="tel"
              value={shippingPhone}
              onChange={(event) => setShippingPhone(event.target.value)}
              placeholder="e.g. +8801712345678"
              maxLength={30}
              required
            />
            <p className="mt-1.5 text-xs text-muted">
              Required so the seller can contact you about delivery.
            </p>
          </div>
          {orderError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {orderError}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOrderOpen(false)}
              disabled={ordering}
            >
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={ordering}>
              {ordering ? "Creating request..." : "Continue to Checkout"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

