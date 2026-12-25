import type { Metadata } from "next";
import BecomeSellerForm from "@/components/seller/become-seller-form";

export const metadata: Metadata = {
  title: "Become a Seller",
};

export default function BuyerBecomeSellerPage() {
  return <BecomeSellerForm />;
}
