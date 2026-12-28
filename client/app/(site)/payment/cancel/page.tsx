import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentCancel } from "@/components/payments/payment-result";

export const metadata: Metadata = {
  title: "Payment Cancelled",
  description: "Your Bechedaw.com checkout was cancelled.",
};

export default function PaymentCancelPage() {
  return (
    <Suspense fallback={<div className="container-page py-20 text-center text-sm text-muted">Loading…</div>}>
      <PaymentCancel />
    </Suspense>
  );
}
