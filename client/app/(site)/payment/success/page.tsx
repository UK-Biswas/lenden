import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentSuccess } from "@/components/payments/payment-result";

export const metadata: Metadata = {
  title: "Payment Success",
  description: "Your Bechedaw.com Stripe payment verification status.",
};

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="container-page py-20 text-center text-sm text-muted">Loading payment status…</div>}>
      <PaymentSuccess />
    </Suspense>
  );
}
