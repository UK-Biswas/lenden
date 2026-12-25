import type { Metadata } from "next";
import SellerListingsView from "@/components/dashboard/seller-listings-view";

export const metadata: Metadata = {
  title: "My Products",
};

export default function SellerListingsPage() {
  return <SellerListingsView mode="all" />;
}
