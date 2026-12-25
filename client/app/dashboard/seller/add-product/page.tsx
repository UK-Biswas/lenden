import type { Metadata } from "next";
import AddProductForm from "@/components/dashboard/add-product-form";

export const metadata: Metadata = {
  title: "Add Product",
};

export default function AddProductPage() {
  return <AddProductForm />;
}
