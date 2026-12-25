import type { Metadata } from "next";
import SellerListingsView from "@/components/dashboard/seller-listings-view";

export const metadata: Metadata = {
  title: "Manage Listings",
};

export default function SellerManageListingsPage() {
  return <SellerListingsView mode="manage" />;
}
