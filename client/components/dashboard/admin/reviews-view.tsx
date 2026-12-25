"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, RefreshCw, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, buildQuery } from "@/lib/api";
import type { PagedResponse } from "@/lib/admin-types";
import type { Review } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/dashboard/pagination";

const RATING_FILTERS = ["all", "5", "4", "3", "2", "1"];

export default function AdminReviewsView() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [rating, setRating] = useState("all");
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<PagedResponse<Review>>(
        `/api/admin/reviews${buildQuery({
          rating: rating === "all" ? "" : rating,
          page,
          limit: 10,
        })}`,
        { auth: true }
      );
      setReviews(res.items || []);
      setMeta({ page: res.page || 1, pages: res.pages || 1, total: res.total || 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reviews");
    } finally {
      setLoading(false);
    }
  }, [rating, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/reviews/${deleteTarget._id}`, {
        method: "DELETE",
        auth: true,
      });
      toast.success(res.message || "Review removed");
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove review");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">Reviews</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Moderate verified buyer reviews submitted after delivered orders. Remove abusive or
            fraudulent content when necessary.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="w-40">
            <Select
              value={rating}
              onChange={(event) => {
                setRating(event.target.value);
                setPage(1);
              }}
              aria-label="Filter reviews by rating"
            >
              {RATING_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {value === "all" ? "All ratings" : `${value} star${value === "1" ? "" : "s"}`}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            <RefreshCw /> Refresh
          </Button>
        </div>
      </div>

      <Card className="mt-6 overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
          </div>
        ) : reviews.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<MessageSquareText className="size-6" />}
              title="No reviews found"
              description={
                rating === "all"
                  ? "No buyers have reviewed delivered orders yet."
                  : "No reviews match the selected rating filter."
              }
              action={
                rating !== "all" ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setRating("all");
                      setPage(1);
                    }}
                  >
                    Show All Ratings
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {reviews.map((review) => (
                <div key={review._id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            className={`size-3.5 ${
                              value <= review.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-border"
                            }`}
                          />
                        ))}
                      </span>
                      <span className="text-xs font-semibold text-primary">{review.rating}.0</span>
                      <span className="text-[11px] text-muted">
                        {formatDate(review.createdAt, true)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-foreground">{review.comment}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                      <span>
                        Reviewer:{" "}
                        <span className="font-semibold text-foreground">
                          {review.reviewer?.name || "Buyer"}
                        </span>
                      </span>
                      <span>
                        Seller:{" "}
                        <span className="font-semibold text-foreground">
                          {review.seller?.businessName || review.seller?.name || "Seller"}
                        </span>
                      </span>
                      {review.listingTitle && (
                        <span>
                          Item:{" "}
                          <span className="font-semibold text-foreground">{review.listingTitle}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="destructive-outline"
                    size="sm"
                    className="shrink-0 self-start"
                    onClick={() => setDeleteTarget(review)}
                  >
                    <Trash2 /> Delete
                  </Button>
                </div>
              ))}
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
        title="Delete this review?"
        description="The review will be permanently removed from the seller's profile and the listing page. This action cannot be undone."
        confirmLabel="Delete Review"
        danger
        loading={deleting}
      />
    </div>
  );
}
