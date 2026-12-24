import type { Metadata } from "next";
import OrderDetailView from "@/components/dashboard/order-detail-view";

export const metadata: Metadata = {
  title: "Purchase Details",
};

export default async function SellerPurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <OrderDetailView
      orderId={id}
      backHref="/dashboard/seller/purchases"
      backLabel="Back to My Purchases"
    />
  );
}
