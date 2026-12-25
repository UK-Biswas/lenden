import type { Metadata } from "next";
import BuyerOverview from "./overview";

export const metadata: Metadata = {
  title: "Buyer Dashboard",
};

export default function BuyerDashboardPage() {
  return <BuyerOverview />;
}
