import type { Metadata } from "next";
import SellerOverview from "./overview";

export const metadata: Metadata = {
  title: "Seller Dashboard",
};

export default function SellerDashboardPage() {
  return <SellerOverview />;
}
