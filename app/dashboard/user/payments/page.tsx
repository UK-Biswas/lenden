import type { Metadata } from "next";
import BuyerPaymentsView from "@/components/dashboard/buyer-payments-view";

export const metadata: Metadata = {
  title: "Payment History",
};

export default function BuyerPaymentsPage() {
  return <BuyerPaymentsView />;
}
