import type { Metadata } from "next";
import AdminCategoriesView from "@/components/dashboard/admin/categories-view";

export const metadata: Metadata = {
  title: "Categories",
};

export default function AdminCategoriesPage() {
  return <AdminCategoriesView />;
}
