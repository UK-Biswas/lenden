"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Eye,
  Package,
  PackagePlus,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Star,
  Truck,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarChart, HorizontalBars } from "@/components/charts";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

interface SellerStats {
  totalListings: number;
  activeListings: number;
  pendingListings: number;
  soldListings: number;
  totalViews: number;
  listingsByStatus: Record<string, number>;
  totalOrders: number;
  totalRevenue: number;
  pendingShipments: number;
  ordersByStatus: Record<string, number>;
  monthlyRevenue: { month: string; revenue: number; orders: number }[];
  monthlyOrders: { month: string; orders: number }[];
  recentOrders: {
    amount: number;
    status: string;
    paymentStatus: string;
    createdAt: string;
    snapshot?: { title: string };
    buyer?: { name?: string; email?: string };
  }[];
  avgRating: number;
  totalReviews: number;
}

function monthLabel(value: string) {
  const [year, month] = value.split("-");
  if (!year || !month) return value;
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-GB", {
    month: "short",
    year: "2-digit",
  });
}

export default function SellerOverview() {
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await apiFetch<{ user: { role: string; sellerStatus?: string | null } }>(
        "/api/users/me",
        { auth: true }
      );
      if (me.user.role !== "seller" || me.user.sellerStatus !== "approved") {
        setPendingApproval(true);
        setStats(null);
        return;
      }
      setPendingApproval(false);
      const res = await apiFetch<SellerStats>("/api/stats/seller", { auth: true });
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load seller statistics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const statusData = useMemo(() => {
    if (!stats) return [];
    return ["approved", "pending", "sold", "rejected", "removed"]
      .filter((status) => stats.listingsByStatus[status])
      .map((status) => ({ label: titleCase(status), value: stats.listingsByStatus[status] }));
  }, [stats]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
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

  if (pendingApproval) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Store overview
          </h1>
        </div>
        <Card className="p-6 sm:p-8">
          <span className="grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-600">
            <ShieldAlert className="size-6" />
          </span>
          <h2 className="mt-4 text-xl font-bold tracking-tight text-primary">
            Your seller account is awaiting approval
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Submit your business details and verification document so an administrator can review
            your seller account. Once approved, you will be able to publish products and see your
            sales analytics here.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/dashboard/user/become-seller">
              <Button variant="secondary">Complete Verification</Button>
            </Link>
            <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
              <RefreshCw /> Check Status
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (error || !stats) {
    return <ErrorState message={error || "Seller overview unavailable"} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const cards = [
    {
      label: "Total Listings",
      value: stats.totalListings,
      hint: `${stats.activeListings} active / ${stats.pendingListings} pending / ${stats.soldListings} sold`,
      icon: <Package className="size-5" />,
      tone: "bg-secondary/10 text-secondary",
    },
    {
      label: "Active Listings",
      value: stats.activeListings,
      hint: `${stats.pendingListings} pending, ${stats.soldListings} sold`,
      icon: <Package className="size-5" />,
      tone: "bg-indigo-100 text-indigo-600",
    },
    {
      label: "Total Orders Received",
      value: stats.totalOrders,
      hint: `${stats.pendingShipments} pending shipment${stats.pendingShipments === 1 ? "" : "s"}`,
      icon: <ShoppingBag className="size-5" />,
      tone: "bg-sky-100 text-sky-600",
    },
    {
      label: "Total Sales Revenue",
      value: formatBDT(stats.totalRevenue),
      hint: "From paid orders",
      icon: <Wallet className="size-5" />,
      tone: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Pending Shipments",
      value: stats.pendingShipments,
      hint: "Paid or COD orders to fulfil",
      icon: <Truck className="size-5" />,
      tone: "bg-amber-100 text-amber-600",
    },
    {
      label: "Listing Views",
      value: stats.totalViews.toLocaleString("en-US"),
      hint: `${stats.totalListings} total listings`,
      icon: <Eye className="size-5" />,
      tone: "bg-accent/25 text-primary",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Store overview
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Track your listings, sales revenue and buyer requests at a glance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
            <RefreshCw /> Refresh
          </Button>
          <Link href="/dashboard/seller/listings/create">
            <Button variant="secondary">
              <PackagePlus /> Add Product
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.label} className="p-5">
            <div className="flex items-center justify-between">
              <span className={`grid size-11 place-items-center rounded-2xl ${card.tone}`}>
                {card.icon}
              </span>
              <span className="text-[11px] text-muted">{card.hint}</span>
            </div>
            <p className="mt-4 text-2xl font-bold tracking-tight text-primary">{card.value}</p>
            <p className="mt-0.5 text-xs font-medium text-muted">{card.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-primary">Monthly revenue</h2>
              <p className="mt-0.5 text-xs text-muted">Paid orders across the last 12 months</p>
            </div>
            <Badge variant="secondary">৳ BDT</Badge>
          </div>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlyRevenue || []).map((row) => ({
                label: monthLabel(row.month),
                value: row.revenue,
              }))}
              format={(value) => `৳${value.toLocaleString("en-BD")}`}
              emptyLabel="No paid orders yet — revenue will appear here"
            />
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-primary">Listings by status</h2>
              <BarChart3 className="size-4 text-secondary" />
            </div>
            <div className="mt-4">
              <HorizontalBars
                data={statusData}
                format={(value) => `${value} listing${value === 1 ? "" : "s"}`}
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-primary">Seller reputation</h2>
                <p className="mt-0.5 text-xs text-muted">From verified delivered-order reviews</p>
              </div>
              <Star className="size-5 fill-amber-400 text-amber-400" />
            </div>
            <div className="mt-4 flex items-end gap-3">
              <p className="text-4xl font-bold tracking-tight text-primary">
                {stats.totalReviews > 0 ? stats.avgRating.toFixed(1) : "—"}
              </p>
              <p className="pb-1 text-sm text-muted">
                {stats.totalReviews > 0
                  ? `from ${stats.totalReviews} review${stats.totalReviews === 1 ? "" : "s"}`
                  : "No reviews yet"}
              </p>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted">
              Buyers can review your store after an order is delivered. Higher ratings help build
              trust on your listings.
            </p>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-primary">Recent Orders</h2>
            <p className="mt-0.5 text-xs text-muted">Latest buyer orders across your listings</p>
          </div>
          <Link href="/dashboard/seller/sales" className="text-xs font-semibold text-secondary hover:underline">
            View all requests
          </Link>
        </div>
        {stats.recentOrders.length === 0 ? (
          <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-border bg-surface/60 p-8 text-center">
            <ShoppingBag className="size-6 text-secondary" />
            <p className="mt-2 text-sm font-semibold text-primary">No buyer requests yet</p>
            <p className="mt-1 max-w-md text-xs text-muted">
              Once buyers place orders on your listings, they will appear here with payment and
              shipping status.
            </p>
            <Link href="/dashboard/seller/listings/create" className="mt-4">
              <Button variant="secondary" size="sm">
                Add a Product <ArrowRight />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {stats.recentOrders.map((order, index) => (
              <div key={index} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-primary">
                    {order.snapshot?.title || "Order item"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {order.buyer?.name || "Buyer"} · {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-primary">{formatBDT(order.amount)}</span>
                  <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
                  <Badge variant={statusTone(order.paymentStatus)}>{titleCase(order.paymentStatus)}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
