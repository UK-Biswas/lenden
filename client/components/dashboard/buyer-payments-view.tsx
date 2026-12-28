"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, Package, ReceiptText, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

function orderIdOf(payment: Payment) {
  return typeof payment.orderId === "string" ? payment.orderId : payment.orderId?._id || "";
}

function orderTitleOf(payment: Payment) {
  const order = typeof payment.orderId === "string" ? undefined : payment.orderId;
  const fromOrder = order as { snapshot?: { title?: string }; listing?: { title?: string } } | undefined;
  return fromOrder?.snapshot?.title || fromOrder?.listing?.title || payment.order?.snapshot?.title || "Marketplace order";
}

export default function BuyerPaymentsView() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ items: Payment[] }>("/api/payments/mine", { auth: true });
      setPayments(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load payment history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const paidTotal = payments
    .filter((payment) => payment.status === "paid")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Buyer Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">Payment History</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Every Stripe checkout transaction linked to your purchase requests, with server-verified status.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <span className="grid size-10 place-items-center rounded-2xl bg-secondary/10 text-secondary">
            <ReceiptText className="size-5" />
          </span>
          <p className="mt-3 text-2xl font-bold text-primary">{payments.length}</p>
          <p className="text-xs text-muted">Transactions</p>
        </Card>
        <Card className="p-5">
          <span className="grid size-10 place-items-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CreditCard className="size-5" />
          </span>
          <p className="mt-3 text-2xl font-bold text-primary">{formatBDT(paidTotal)}</p>
          <p className="text-xs text-muted">Total paid</p>
        </Card>
        <Card className="p-5">
          <span className="grid size-10 place-items-center rounded-2xl bg-amber-100 text-amber-600">
            <Package className="size-5" />
          </span>
          <p className="mt-3 text-2xl font-bold text-primary">
            {payments.filter((payment) => payment.status === "paid").length}
          </p>
          <p className="text-xs text-muted">Successful payments</p>
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<ReceiptText className="size-6" />}
              title="No payments yet"
              description="Payment transactions appear here once you start a Stripe checkout for your order."
              action={
                <Link href="/dashboard/user/orders">
                  <Button variant="secondary">View My Orders</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Seller</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((payment) => {
                  const orderId = orderIdOf(payment);
                  return (
                    <tr key={payment._id} className="hover:bg-surface/40">
                      <td className="px-5 py-3.5 font-mono text-[11px] text-muted">{payment.transactionId}</td>
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/dashboard/user/orders/${orderId}`}
                          className="font-semibold text-secondary hover:underline"
                        >
                          {orderTitleOf(payment)}
                        </Link>
                        <p className="mt-0.5 font-mono text-[10px] text-muted">{orderId}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted">
                        {payment.seller?.businessName || payment.seller?.name || "Bechedaw Seller"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-primary">
                        {formatBDT(payment.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted">{titleCase(payment.method)}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={statusTone(payment.status)}>{titleCase(payment.status)}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                        {formatDate(payment.createdAt, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
