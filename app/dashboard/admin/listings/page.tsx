import type { Metadata } from "next";
import AdminProductsView from "@/components/dashboard/admin/products-view";

export const metadata: Metadata = {
  title: "Manage Listings",
};

export default function AdminListingsPage() {
  return <AdminProductsView />;
}
