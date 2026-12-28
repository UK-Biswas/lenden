"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  Package,
  RefreshCw,
  ShoppingBag,
  Star,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Order, Review } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarChart, HorizontalBars } from "@/components/charts";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

interface BuyerStats {
  totalOrders: number;
  totalSpent: number;
  wishlistCount: number;
  statusCounts: { _id: string; count: number }[];
  recentOrders: Order[];
  monthlySpend: { _id: string; total: number }[];
  recentReviews: Review[];
}

const STATUS_ORDER = ["pending", "confirmed", "shipped", "delivered", "cancelled", "refunded"];

function monthLabel(value: string) {
  const [year, month] = value.split("-");
  if (!year || !month) return value;
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
}

export default function BuyerOverview() {
  const { data: session } = authClient.useSession();
  const [stats, setStats] = useState<BuyerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<BuyerStats>("/api/users/me/stats", { auth: true });
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load buyer statistics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const statusMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of stats?.statusCounts || []) map[item._id] = item.count;
    return map;
  }, [stats]);

  const firstName = (session?.user?.name || "there").split(" ")[0];

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return <ErrorState message={error || "Buyer overview unavailable"} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const cards = [
    {
      label: "Total Orders Placed",
      value: stats.totalOrders,
      icon: <Package className="size-5" />,
      tone: "bg-secondary/10 text-secondary",
    },
    {
      label: "Total Amount Spent",
      value: formatBDT(stats.totalSpent),
      icon: <Wallet className="size-5" />,
      tone: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Wishlist Count",
      value: stats.wishlistCount,
      icon: <Heart className="size-5" />,
      tone: "bg-rose-100 text-rose-500",
    },
    {
      label: "Delivered Orders",
      value: statusMap.delivered || 0,
      icon: <CheckCircle2 className="size-5" />,
      tone: "bg-amber-100 text-amber-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Buyer Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Here is a snapshot of your purchases, spending and saved items on Bechedaw.com.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} className="p-5">
            <div className="flex items-center justify-between">
              <span className={`grid size-11 place-items-center rounded-2xl ${card.tone}`}>
                {card.icon}
              </span>
              <ArrowRight className="size-4 text-muted/50" />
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
              <h2 className="text-base font-semibold text-primary">Monthly spending</h2>
              <p className="mt-0.5 text-xs text-muted">Paid orders only</p>
            </div>
            <Badge variant="secondary">Last 12 months</Badge>
          </div>
          <div className="mt-5">
            <BarChart
              data={(stats.monthlySpend || []).map((row) => ({
                label: monthLabel(row._id),
                value: row.total,
              }))}
              format={(value) => `৳${value.toLocaleString("en-BD")}`}
              emptyLabel="No paid orders yet — spending will appear here"
            />
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Order status breakdown</h2>
            <div className="mt-4">
              <HorizontalBars
                data={STATUS_ORDER.filter((status) => statusMap[status]).map((status) => ({
                  label: titleCase(status),
                  value: statusMap[status],
                }))}
                format={(value) => `${value} order${value === 1 ? "" : "s"}`}
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Quick actions</h2>
            <div className="mt-4 grid gap-2">
              <Link href="/listings">
                <Button variant="secondary" className="w-full justify-between">
                  <span className="inline-flex items-center gap-2"><ShoppingBag className="size-4" /> Browse Listings</span>
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/dashboard/user/orders">
                <Button variant="outline" className="w-full justify-between">
                  <span className="inline-flex items-center gap-2"><Package className="size-4" /> My Orders</span>
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/dashboard/user/reviews">
                <Button variant="outline" className="w-full justify-between">
                  <span className="inline-flex items-center gap-2"><Star className="size-4" /> My Reviews</span>
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/dashboard/user/become-seller">
                <Button variant="outline" className="w-full justify-between">
                  <span className="inline-flex items-center gap-2"><Star className="size-4" /> Become a Seller</span>
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-primary">Recent Orders</h2>
            <Link href="/dashboard/user/orders" className="text-xs font-semibold text-secondary hover:underline">
              View all
            </Link>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border bg-surface/60 p-5 text-center text-sm text-muted">
              You have not placed any purchase requests yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {stats.recentOrders.map((order) => (
                <div key={order._id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-primary">
                      {order.snapshot?.title || "Order item"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-primary">{formatBDT(order.amount)}</p>
                    <Badge variant={statusTone(order.status)} className="mt-1">
                      {titleCase(order.status)}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-primary">Recent Reviews</h2>
            <Link href="/dashboard/user/reviews" className="text-xs font-semibold text-secondary hover:underline">
              View all reviews
            </Link>
          </div>
          {stats.recentReviews.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border bg-surface/60 p-5 text-center text-sm text-muted">
              Reviews can be submitted after an order is marked delivered.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.recentReviews.map((review) => (
                <div key={review._id} className="rounded-xl border border-border bg-surface/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-primary">
                      {review.seller?.businessName || review.seller?.name || "Seller"}
                    </p>
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" /> {review.rating}.0
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-muted">{review.comment}</p>
                  <p className="mt-1 text-[11px] text-muted/70">{formatDate(review.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
