import type { Metadata } from "next";
import SellerRequestsView from "@/components/dashboard/seller-requests-view";

export const metadata: Metadata = {
  title: "My Sales",
};

export default function SellerSalesPage() {
  return (
    <SellerRequestsView
      title="My Sales"
      description="Review buyer orders on your listings, ship paid orders and mark deliveries complete."
    />
  );
}
