import type { Metadata } from "next";
import BuyerOrdersView from "@/components/dashboard/buyer-orders-view";

export const metadata: Metadata = {
  title: "My Purchases",
};

export default function SellerPurchasesPage() {
  return (
    <BuyerOrdersView
      title="My Purchases"
      description="Orders you placed as a buyer. Their payment, shipping and review actions work the same way as buyer orders."
      detailBase="/dashboard/seller/purchases"
    />
  );
}
