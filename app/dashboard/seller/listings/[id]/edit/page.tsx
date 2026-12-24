import type { Metadata } from "next";
import SellerEditListingView from "@/components/dashboard/seller-edit-listing-view";

export const metadata: Metadata = {
  title: "Edit Listing",
};

export default async function SellerEditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SellerEditListingView listingId={id} />;
}
