"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Package, RefreshCw, Star } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Review } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function BuyerReviewsView() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ items: Review[] }>("/api/reviews/me", { auth: true });
      setReviews(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your reviews");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-52" />
        <div className="grid gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Buyer Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">My Reviews</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Reviews you have submitted for delivered orders. You can review each delivered order once.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            <RefreshCw /> Refresh
          </Button>
          <Link href="/dashboard/user/orders">
            <Button variant="secondary">
              <Package /> My Orders
            </Button>
          </Link>
        </div>
      </div>

      {error ? (
        <div className="mt-6">
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Star className="size-6" />}
            title="No reviews yet"
            description="After an order is delivered, open the order details or My Orders page to leave a verified review."
            action={
              <Link href="/dashboard/user/orders">
                <Button variant="secondary">Go to My Orders</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {reviews.map((review) => (
            <Card key={review._id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-primary">
                    {review.listingTitle || "Marketplace item"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Seller:{" "}
                    <span className="font-medium text-foreground">
                      {review.seller?.businessName || review.seller?.name || "Bechedaw Seller"}
                    </span>
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" /> {review.rating}.0
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted">{review.comment}</p>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted">
                <span>{formatDate(review.createdAt, true)}</span>
                <Link
                  href={`/dashboard/user/orders/${review.orderId}`}
                  className="font-semibold text-secondary hover:underline"
                >
                  View order details
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
