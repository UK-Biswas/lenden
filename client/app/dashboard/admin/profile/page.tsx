import type { Metadata } from "next";
import ProfileForm from "@/components/dashboard/profile-form";

export const metadata: Metadata = {
  title: "Admin Profile",
};

export default function AdminProfilePage() {
  return <ProfileForm />;
}
