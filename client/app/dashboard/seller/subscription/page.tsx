import type { Metadata } from "next";
import { Suspense } from "react";
import SellerSubscriptionView from "@/components/dashboard/seller-subscription-view";

export const metadata: Metadata = {
  title: "Seller Subscription",
};

export default function SellerSubscriptionPage() {
  return (
    <Suspense fallback={<div className="space-y-5"><div className="h-9 w-56 animate-pulse rounded-xl bg-surface-2" /><div className="h-64 animate-pulse rounded-2xl bg-surface-2" /></div>}>
      <SellerSubscriptionView />
    </Suspense>
  );
}
