import type { Metadata } from "next";
import AddProductForm from "@/components/dashboard/add-product-form";

export const metadata: Metadata = {
  title: "Create Listing",
};

export default function SellerCreateListingPage() {
  return <AddProductForm />;
}
