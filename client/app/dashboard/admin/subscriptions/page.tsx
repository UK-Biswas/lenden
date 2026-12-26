import type { Metadata } from "next";
import AdminSubscriptionsView from "@/components/dashboard/admin/subscriptions-view";

export const metadata: Metadata = {
  title: "Subscription Management",
};

export default function AdminSubscriptionsPage() {
  return <AdminSubscriptionsView />;
}
