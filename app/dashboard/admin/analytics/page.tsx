import type { Metadata } from "next";
import AdminAnalyticsView from "@/components/dashboard/admin/analytics-view";

export const metadata: Metadata = {
  title: "Platform Statistics",
};

export default function AdminAnalyticsPage() {
  return <AdminAnalyticsView />;
}
