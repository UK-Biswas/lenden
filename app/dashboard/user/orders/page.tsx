import type { Metadata } from "next";
import BuyerOrdersView from "@/components/dashboard/buyer-orders-view";

export const metadata: Metadata = {
  title: "My Orders",
};

export default function BuyerOrdersPage() {
  return <BuyerOrdersView />;
}
