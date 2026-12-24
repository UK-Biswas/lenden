"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Payment, User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function SellerSubscriptionView() {
  const [user, setUser] = useState<User | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await apiFetch<{ user: User }>("/api/users/me", { auth: true });
      setUser(me.user);
      if (me.user.role === "seller" && me.user.sellerStatus === "approved") {
        const res = await apiFetch<{ items: Payment[] }>("/api/seller/payments", { auth: true });
        setPayments(res.items || []);
      } else {
        setPayments([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load subscription details");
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
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-5 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !user) {
    return <ErrorState message={error || "Subscription details unavailable"} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const approved = user.role === "seller" && user.sellerStatus === "approved";
  const paidTotal = payments
    .filter((payment) => payment.status === "paid")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const perks = [
    {
      icon: <Store className="size-5" />,
      title: "Unlimited storefront access",
      text: "Publish listings across all active categories with up to 6 images per product.",
    },
    {
      icon: <ShieldCheck className="size-5" />,
      title: "Verified seller badge",
      text: "Approved sellers are marked as verified, building trust with buyers on every listing.",
    },
    {
      icon: <BadgeCheck className="size-5" />,
      title: "Buyer request management",
      text: "Track orders, mark shipments and confirm deliveries from one seller dashboard.",
    },
    {
      icon: <Sparkles className="size-5" />,
      title: "Verified buyer reviews",
      text: "Collect reviews from buyers after delivered orders and grow your seller rating.",
    },
  ];

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Subscription
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Review your seller account approval status and marketplace payment history.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <Card className="relative overflow-hidden bg-primary p-6 text-white lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-secondary/40 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-accent">
                <Store className="size-3.5" /> Seller Access
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                {approved ? "Your seller account is active" : "Activation pending approval"}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
                {approved
                  ? "You have full access to product publishing, buyer request management and seller analytics. Customer order payments are handled securely through Stripe checkout on each order."
                  : "Complete your seller verification and wait for an administrator to approve your account. Once approved, your seller access becomes active."}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/dashboard/seller/listings/create">
                  <Button variant="accent" disabled={!approved}>
                    Add Product
                  </Button>
                </Link>
                {!approved && (
                  <Link href="/become-seller">
                    <Button
                      variant="outline"
                      className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    >
                      Complete Verification
                    </Button>
                  </Link>
                )}
              </div>
            </div>
            <div className="shrink-0 rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Status</p>
              <p className="mt-1.5 text-lg font-bold text-accent">
                {approved ? "Active" : titleCase(user.sellerStatus || "Pending")}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-secondary">
            <CreditCard className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-primary">Account summary</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Subscription charges are not configured for this account. For billing or plan questions,
            contact support@lenden.com.
          </p>
          <div className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted">Account type</span>
              <span className="font-semibold text-primary">Seller</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Approval status</span>
              <span className="font-semibold text-primary">
                {approved ? "Active" : titleCase(user.sellerStatus || "Pending")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Transactions</span>
              <span className="font-semibold text-primary">{payments.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Paid sales volume</span>
              <span className="font-semibold text-primary">{formatBDT(paidTotal)}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-5 p-5 sm:p-6">
        <h2 className="text-base font-semibold text-primary">Included with seller access</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {perks.map((perk) => (
            <div key={perk.title} className="flex items-start gap-3 rounded-2xl border border-border bg-surface/50 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-secondary shadow-sm">
                {perk.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-primary">{perk.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{perk.text}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
              <ReceiptText className="size-4 text-secondary" /> Sales &amp; payment history
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Verified transactions associated with orders on your listings.
            </p>
          </div>
          <Badge variant="secondary">{payments.length} record{payments.length === 1 ? "" : "s"}</Badge>
        </div>

        {!approved ? (
          <p className="p-6 text-center text-sm text-muted">
            Payment history becomes available once your seller account is approved.
          </p>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center p-8 text-center">
            <CheckCircle2 className="size-7 text-secondary" />
            <p className="mt-2 text-sm font-semibold text-primary">No transactions yet</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted">
              Once a buyer pays for one of your listings, the verified Stripe transaction will appear
              here with its amount and status.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-5 py-3">Transaction</th>
                  <th className="px-5 py-3">Order item</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((payment) => (
                  <tr key={payment._id} className="hover:bg-surface/50">
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-semibold text-primary">#{payment.transactionId}</p>
                      <p className="mt-0.5 text-[11px] capitalize text-muted">{payment.method}</p>
                    </td>
                    <td className="max-w-[240px] px-5 py-3.5">
                      <p className="truncate text-sm font-medium text-foreground">
                        {payment.order?.snapshot?.title || "Order payment"}
                      </p>
                      {typeof payment.orderId === "string" && (
                        <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                          {payment.orderId}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                      {formatDate(payment.createdAt, true)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-primary">
                      {formatBDT(payment.amount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={statusTone(payment.status)}>{titleCase(payment.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
