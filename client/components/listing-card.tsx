import Link from "next/link";
import { ArrowRight, MapPin, Star } from "lucide-react";
import type { Listing } from "@/lib/types";
import { CONDITION_LABELS, formatBDT } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function ListingCard({
  listing,
  className,
  compact = false,
}: {
  listing: Listing;
  className?: string;
  compact?: boolean;
}) {
  const categoryName =
    typeof listing.categoryId === "object" && listing.categoryId
      ? listing.categoryId.name
      : listing.category?.name;
  const sellerName = listing.seller?.businessName || listing.seller?.name || "Bechedaw Seller";
  const image = listing.images?.[0];
  const isSold = listing.status === "sold";

  return (
    <Link
      href={`/listings/${listing._id}`}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-[0_8px_30px_rgba(23,21,47,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-[0_16px_40px_rgba(23,21,47,0.09)]",
        className
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={listing.title}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-surface-2 to-accent/25 text-sm text-muted">
            No image
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant="accent" className="bg-white/95 text-primary shadow-sm">
            {CONDITION_LABELS[listing.condition] || listing.condition}
          </Badge>
          {listing.isFeatured && !isSold && (
            <Badge className="bg-primary/95 text-white shadow-sm">Featured</Badge>
          )}
          {isSold && <Badge variant="danger" className="shadow-sm">Sold</Badge>}
        </div>
      </div>

      <div className={cn("flex flex-1 flex-col p-4", compact && "p-3.5")}>
        {categoryName && (
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            {categoryName}
          </p>
        )}
        <h3 className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug text-primary transition-colors group-hover:text-secondary">
          {listing.title}
        </h3>
        {!compact && (
          <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{listing.description}</p>
        )}
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="text-lg font-bold tracking-tight text-primary">{formatBDT(listing.price)}</p>
          {typeof listing.sellerRating === "number" && listing.sellerRating > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              {listing.sellerRating.toFixed(1)}
            </span>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{listing.location}</span>
          </span>
          <span className="max-w-[50%] truncate font-medium text-foreground/80">{sellerName}</span>
        </div>
        <span className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-secondary/10 text-xs font-semibold text-secondary transition-colors group-hover:bg-secondary group-hover:text-white">
          View Details <ArrowRight className="size-3.5" />
        </span>
      </div>
    </Link>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white">
      <div className="aspect-[4/3] animate-pulse bg-surface-2" />
      <div className="space-y-3 p-4">
        <div className="h-2.5 w-16 animate-pulse rounded bg-surface-2" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-surface-2" />
        <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
        <div className="h-5 w-24 animate-pulse rounded bg-surface-2" />
      </div>
    </div>
  );
}

export function ListingGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <ListingCardSkeleton key={i} />
      ))}
    </div>
  );
}
