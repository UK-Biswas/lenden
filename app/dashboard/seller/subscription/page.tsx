import type { Metadata } from "next";
import SellerSubscriptionView from "@/components/dashboard/seller-subscription-view";

export const metadata: Metadata = {
  title: "Seller Subscription",
};

export default function SellerSubscriptionPage() {
  return <SellerSubscriptionView />;
}
