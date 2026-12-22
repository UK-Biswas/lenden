import type { Metadata } from "next";
import BuyerOrdersView from "@/components/dashboard/buyer-orders-view";

export const metadata: Metadata = {
  title: "Purchase Requests",
};

export default function BuyerOrdersPage() {
  return <BuyerOrdersView />;
}
