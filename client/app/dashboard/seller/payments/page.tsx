import type { Metadata } from "next";
import SellerPaymentsView from "@/components/dashboard/seller-payments-view";

export const metadata: Metadata = {
  title: "Payment History",
};

export default function SellerPaymentsHistoryPage() {
  return <SellerPaymentsView />;
}
