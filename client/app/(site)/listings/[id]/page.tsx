import type { Metadata } from "next";
import ListingDetail from "@/components/listings/listing-detail";

export const metadata: Metadata = {
  title: "Listing Details",
  description: "View item details, seller information and buyer reviews on Bechedaw.com.",
};

export const dynamic = "force-dynamic";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ListingDetail id={id} />;
}
