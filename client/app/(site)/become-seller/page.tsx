import type { Metadata } from "next";
import BecomeSellerForm from "@/components/seller/become-seller-form";

export const metadata: Metadata = {
  title: "Become a Seller",
  description: "Apply for a verified Bechedaw.com seller account and start selling.",
};

export default function BecomeSellerPage() {
  return <BecomeSellerForm />;
}
