"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Layers,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AdminStats } from "@/lib/admin-types";
import { monthLabel } from "@/lib/admin-types";
import { formatBDT, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { BarChart, HorizontalBars } from "@/components/charts";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminAnalyticsView() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setStats(await apiFetch<AdminStats>("/api/stats/admin", { auth: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load platform statistics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-5 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return <ErrorState message={error || "Analytics unavailable"} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const t = stats.totals;
  const summary = [
    { label: "Accounts", value: t.totalAccounts, icon: <Users className="size-5" /> },
    { label: "Orders", value: t.totalOrders, icon: <Activity className="size-5" /> },
    { label: "Paid revenue", value: formatBDT(t.totalRevenue), icon: <TrendingUp className="size-5" /> },
    { label: "Listings", value: t.totalListings, icon: <Layers className="size-5" /> },
  ];

  const orderStatusData = Object.entries(stats.ordersByStatus).map(([label, value]) => ({
    label: titleCase(label),
    value,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Platform Statistics
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Aggregated analytics from MongoDB across users, listings, orders, applications and payments.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => (
          <Card key={item.label} className="flex items-center gap-4 p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-secondary">
              {item.icon}
            </span>
            <div>
              <p className="text-xl font-bold tracking-tight text-primary">{item.value}</p>
              <p className="text-xs text-muted">{item.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
                <BarChart3 className="size-4 text-secondary" /> Monthly revenue
              </h2>
              <p className="mt-0.5 text-xs text-muted">Paid orders by month</p>
            </div>
            <Badge variant="secondary">Last 12 months</Badge>
          </div>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyOrders || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.revenue || 0,
              }))}
              format={(value) => `৳${value.toLocaleString("en-BD")}`}
              emptyLabel="No order revenue data yet"
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-primary">Orders per month</h2>
              <p className="mt-0.5 text-xs text-muted">All order statuses</p>
            </div>
          </div>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyOrders || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.orders || 0,
              }))}
              format={(value) => `${value} order${value === 1 ? "" : "s"}`}
              emptyLabel="No orders yet"
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-primary">Listings added per month</h2>
          <p className="mt-0.5 text-xs text-muted">Supply growth across the marketplace</p>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyListings || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.listings || 0,
              }))}
              format={(value) => `${value} listing${value === 1 ? "" : "s"}`}
              emptyLabel="No listings data yet"
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-primary">Seller applications trend</h2>
          <p className="mt-0.5 text-xs text-muted">Applications received per month</p>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyApplications || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.applications || 0,
              }))}
              format={(value) => `${value} application${value === 1 ? "" : "s"}`}
              emptyLabel="No seller applications yet"
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-primary">Orders by status</h2>
          <div className="mt-4">
            <HorizontalBars
              data={orderStatusData}
              format={(value) => `${value} order${value === 1 ? "" : "s"}`}
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-primary">Users by role</h2>
          <div className="mt-4">
            <HorizontalBars
              data={Object.entries(stats.usersByRole).map(([role, value]) => ({
                label: role === "user" ? "Buyer" : titleCase(role),
                value,
              }))}
              format={(value) => `${value} account${value === 1 ? "" : "s"}`}
            />
          </div>
          <div className="mt-5 border-t border-border pt-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
              Seller statuses
            </p>
            <HorizontalBars
              data={Object.entries(stats.sellerStatuses).map(([role, value]) => ({
                label: titleCase(role),
                value,
              }))}
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-primary">Popular categories</h2>
          <p className="mt-0.5 text-xs text-muted">By total listings</p>
          {stats.popularCategories.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border bg-surface/60 p-5 text-center text-sm text-muted">
              No categories with listings yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.popularCategories.map((category) => (
                <div
                  key={category.categoryId || category.name}
                  className="rounded-xl border border-border bg-surface/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-primary">{category.name}</p>
                    <Badge variant="secondary">{category.listingCount} listings</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">{category.approvedCount} active</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.round(
                            (category.listingCount /
                              Math.max(1, ...stats.popularCategories.map((c) => c.listingCount))) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
