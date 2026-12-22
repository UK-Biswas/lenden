"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import type { Listing } from "@/lib/types";
import { ListingCard, ListingGridSkeleton } from "@/components/listing-card";
import { EmptyState, ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";

export default function WishlistView() {
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ items: Listing[] }>("/api/users/wishlist", { auth: true });
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wishlist");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  async function removeItem(listingId: string) {
    setRemovingId(listingId);
    try {
      const res = await apiFetch<{ added: boolean; message: string }>(`/api/users/wishlist/${listingId}`, {
        method: "POST",
        auth: true,
      });
      toast.success(res.message || "Removed from wishlist");
      setItems((prev) => prev.filter((item) => item._id !== listingId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove item");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Saved for later</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">Wishlist</h1>
          <p className="mt-1.5 text-sm text-muted">
            Keep track of listings you love and remove them once you no longer need them.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="mt-6">
        {loading ? (
          <ListingGridSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Heart className="size-6" />}
            title="Your wishlist is empty"
            description="Tap the heart on any listing to save it here for later."
            action={
              <Link href="/listings">
                <Button variant="secondary">Browse Listings</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((listing) => (
              <div key={listing._id} className="relative">
                <ListingCard listing={listing} />
                <button
                  type="button"
                  aria-label={`Remove ${listing.title} from wishlist`}
                  onClick={() => removeItem(listing._id)}
                  disabled={removingId === listing._id}
                  className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full border border-border bg-white/95 text-rose-500 shadow-sm transition hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
