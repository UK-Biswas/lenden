import type { Metadata } from "next";
import CategoriesGrid from "@/components/listings/categories-grid";

export const metadata: Metadata = {
  title: "Categories",
  description: "Browse all Bechedaw.com marketplace categories.",
};

export default function CategoriesPage() {
  return <CategoriesGrid />;
}
