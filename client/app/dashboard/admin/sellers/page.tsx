import type { Metadata } from "next";
import AdminSellersView from "@/components/dashboard/admin/sellers-view";

export const metadata: Metadata = {
  title: "Seller Requests",
};

export default function AdminSellersPage() {
  return <AdminSellersView />;
}
