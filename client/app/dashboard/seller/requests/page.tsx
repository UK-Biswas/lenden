import type { Metadata } from "next";
import SellerRequestsView from "@/components/dashboard/seller-requests-view";

export const metadata: Metadata = {
  title: "Buyer Requests",
};

export default function SellerRequestsPage() {
  return <SellerRequestsView />;
}
