"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  Clock,
  FileCheck2,
  Package,
  RefreshCw,
  ShoppingBag,
  Star,
  Users,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AdminStats, PagedResponse } from "@/lib/admin-types";
import { monthLabel } from "@/lib/admin-types";
import { formatBDT, formatDate } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { statusTone, titleCase } from "@/lib/format";
import { BarChart, HorizontalBars } from "@/components/charts";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, ordersRes] = await Promise.all([
        apiFetch<AdminStats>("/api/stats/admin", { auth: true }),
        apiFetch<PagedResponse<Order>>("/api/admin/orders?limit=5", { auth: true }),
      ]);
      setStats(statsRes);
      setRecentOrders(ordersRes.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load admin statistics");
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return <ErrorState message={error || "Admin overview unavailable"} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const t = stats.totals;
  const cards = [
    {
      label: "Total Accounts",
      value: t.totalAccounts.toLocaleString("en-US"),
      hint: `${t.bannedUsers} banned`,
      icon: <Users className="size-5" />,
      tone: "bg-secondary/10 text-secondary",
    },
    {
      label: "Approved Sellers",
      value: t.approvedSellers.toLocaleString("en-US"),
      hint: `${t.pendingSellers} pending`,
      icon: <FileCheck2 className="size-5" />,
      tone: "bg-indigo-100 text-indigo-600",
    },
    {
      label: "Active Listings",
      value: t.activeListings.toLocaleString("en-US"),
      hint: `${t.pendingListings} awaiting review`,
      icon: <Package className="size-5" />,
      tone: "bg-amber-100 text-amber-600",
    },
    {
      label: "Total Orders",
      value: t.totalOrders.toLocaleString("en-US"),
      hint: `${t.soldListings} listings sold`,
      icon: <ShoppingBag className="size-5" />,
      tone: "bg-sky-100 text-sky-600",
    },
    {
      label: "Paid Order Revenue",
      value: formatBDT(t.totalRevenue),
      hint: "From paid orders",
      icon: <Wallet className="size-5" />,
      tone: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Payment Volume",
      value: formatBDT(t.paidTransactionsVolume),
      hint: `${t.transactions} transactions`,
      icon: <CircleDollarSign className="size-5" />,
      tone: "bg-teal-100 text-teal-600",
    },
    {
      label: "Pending Applications",
      value: t.pendingApplications.toLocaleString("en-US"),
      hint: "Seller verification queue",
      icon: <Clock className="size-5" />,
      tone: "bg-rose-100 text-rose-500",
    },
    {
      label: "Total Listings",
      value: t.totalListings.toLocaleString("en-US"),
      hint: `${t.totalUsers} buyers · ${t.totalSellers} sellers`,
      icon: <Star className="size-5" />,
      tone: "bg-orange-100 text-orange-600",
    },
  ];

  const quickLinks = [
    { href: "/dashboard/admin/sellers", label: "Review seller requests", icon: <FileCheck2 className="size-4" /> },
    { href: "/dashboard/admin/listings", label: "Moderate pending listings", icon: <Package className="size-4" /> },
    { href: "/dashboard/admin/users", label: "Manage users", icon: <Users className="size-4" /> },
    { href: "/dashboard/admin/analytics", label: "Platform statistics", icon: <BarChart3 className="size-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Platform overview
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Monitor accounts, seller approvals, listings, orders and payment activity on Bechedaw.com.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
            <RefreshCw /> Refresh
          </Button>
          <Link href="/dashboard/admin/analytics">
            <Button variant="secondary">
              <BarChart3 /> Full Analytics
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} className="p-5">
            <div className="flex items-center justify-between">
              <span className={`grid size-11 place-items-center rounded-2xl ${card.tone}`}>{card.icon}</span>
              <span className="text-[11px] text-muted">{card.hint}</span>
            </div>
            <p className="mt-4 text-2xl font-bold tracking-tight text-primary">{card.value}</p>
            <p className="mt-0.5 text-xs font-medium text-muted">{card.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-primary">Monthly listings trend</h2>
              <p className="mt-0.5 text-xs text-muted">Listings created per month (last 12 months)</p>
            </div>
            <Badge variant="secondary">MongoDB aggregation</Badge>
          </div>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyListings || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.listings,
              }))}
              format={(value) => `${value} listing${value === 1 ? "" : "s"}`}
              color="var(--secondary)"
              emptyLabel="No listings created yet"
            />
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-primary">Monthly orders trend</h2>
              <p className="mt-0.5 text-xs text-muted">Orders placed per month (last 12 months)</p>
            </div>
            <Badge variant="secondary">MongoDB aggregation</Badge>
          </div>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyOrders || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.orders,
              }))}
              format={(value) => `${value} order${value === 1 ? "" : "s"}`}
              color="var(--accent)"
              emptyLabel="No orders placed yet"
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-primary">Recent orders</h2>
              <p className="mt-0.5 text-xs text-muted">Latest purchase activity across the marketplace</p>
            </div>
            <Link href="/dashboard/admin/orders" className="text-xs font-semibold text-secondary hover:underline">
              View all orders
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border bg-surface/60 p-6 text-center text-sm text-muted">
              No orders have been placed yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr className="border-b border-border">
                    <th className="pb-2 pr-3">Item</th>
                    <th className="pb-2 pr-3">Buyer</th>
                    <th className="pb-2 pr-3">Amount</th>
                    <th className="pb-2 pr-3">Order</th>
                    <th className="pb-2">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentOrders.map((order) => (
                    <tr key={order._id}>
                      <td className="max-w-[200px] py-3 pr-3">
                        <p className="truncate font-medium text-primary">{order.snapshot?.title || "Item"}</p>
                        <p className="mt-0.5 text-[11px] text-muted">{formatDate(order.createdAt)}</p>
                      </td>
                      <td className="max-w-[150px] truncate py-3 pr-3 text-xs text-muted">
                        {order.buyer?.name || "Buyer"}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 font-semibold text-primary">
                        {formatBDT(order.amount)}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
                      </td>
                      <td className="py-3">
                        <Badge variant={statusTone(order.paymentStatus)}>{titleCase(order.paymentStatus)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Listings by status</h2>
            <div className="mt-4">
              <HorizontalBars
                data={Object.entries(stats.listingsByStatus).map(([label, value]) => ({
                  label: titleCase(label),
                  value,
                }))}
                format={(value) => `${value} listing${value === 1 ? "" : "s"}`}
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Quick actions</h2>
            <div className="mt-4 grid gap-2">
              {quickLinks.map((link) => (
                <Link key={link.href} href={link.href}>
                  <Button variant="outline" className="w-full justify-between">
                    <span className="inline-flex items-center gap-2">
                      {link.icon} {link.label}
                    </span>
                    <ArrowRight className="size-4" />
                  </Button>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
