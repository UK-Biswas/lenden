import { ListingGridSkeleton } from "@/components/listing-card";

export default function SiteLoading() {
  return (
    <div className="animate-pulse">
      <div className="h-[420px] bg-primary/95" />
      <div className="container-page py-14">
        <div className="h-4 w-32 rounded bg-surface-2" />
        <div className="mt-3 h-8 w-72 rounded bg-surface-2" />
        <div className="mt-8">
          <ListingGridSkeleton count={8} />
        </div>
      </div>
    </div>
  );
}
