import type { Metadata } from "next";
import BuyerReviewsView from "@/components/dashboard/buyer-reviews-view";

export const metadata: Metadata = {
  title: "My Reviews",
};

export default function BuyerReviewsPage() {
  return <BuyerReviewsView />;
}
