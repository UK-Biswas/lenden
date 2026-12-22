import type { Metadata } from "next";
import ProfileForm from "@/components/dashboard/profile-form";

export const metadata: Metadata = {
  title: "Seller Profile",
};

export default function SellerProfilePage() {
  return <ProfileForm />;
}
