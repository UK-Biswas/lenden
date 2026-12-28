import { Suspense } from "react";
import type { Metadata } from "next";
import ListingsBrowser from "@/components/listings/listings-browser";
import { ListingGridSkeleton } from "@/components/listing-card";

export const metadata: Metadata = {
  title: "Category Listings",
  description: "Explore moderated pre-owned listings by category on Bechedaw.com.",
};

export const dynamic = "force-dynamic";

export default async function CategoryListingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="container-page py-14">
          <ListingGridSkeleton count={6} />
        </div>
      }
    >
      <ListingsBrowser lockedCategoryId={id} />
    </Suspense>
  );
}
