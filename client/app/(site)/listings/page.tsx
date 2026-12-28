import { Suspense } from "react";
import type { Metadata } from "next";
import ListingsBrowser from "@/components/listings/listings-browser";
import { ListingGridSkeleton } from "@/components/listing-card";

export const metadata: Metadata = {
  title: "Browse Listings",
  description: "Search and filter verified pre-owned listings on Bechedaw.com.",
};

export const dynamic = "force-dynamic";

export default function ListingsPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-14">
          <ListingGridSkeleton count={6} />
        </div>
      }
    >
      <ListingsBrowser />
    </Suspense>
  );
}
