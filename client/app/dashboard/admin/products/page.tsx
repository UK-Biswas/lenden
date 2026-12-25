import type { Metadata } from "next";
import AdminProductsView from "@/components/dashboard/admin/products-view";

export const metadata: Metadata = {
  title: "Manage Products",
};

export default function AdminProductsPage() {
  return <AdminProductsView />;
}
