"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CircleDollarSign,
  CreditCard,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { apiFetch, buildQuery } from "@/lib/api";
import type { Payment } from "@/lib/types";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/dashboard/pagination";

interface PaymentsResponse {
  items: Payment[];
  totals: { totalPaid: number; totalRefunded: number; count: number };
  total: number;
  page: number;
  limit: number;
  pages: number;
}

const STATUS_FILTERS = ["all", "paid", "pending", "failed", "refunded"];

export default function AdminTransactionsView() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [totals, setTotals] = useState({ totalPaid: 0, totalRefunded: 0, count: 0 });
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<PaymentsResponse>(
        `/api/admin/payments${buildQuery({ status, page, limit: 10 })}`,
        { auth: true }
      );
      setPayments(res.items || []);
      setTotals(res.totals || { totalPaid: 0, totalRefunded: 0, count: 0 });
      setMeta({ page: res.page || 1, pages: res.pages || 1, total: res.total || 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load transactions");
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const summary = [
    {
      label: "Paid volume",
      value: formatBDT(totals.totalPaid),
      hint: "Verified paid transactions",
      icon: <Wallet className="size-5" />,
      tone: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Refunded volume",
      value: formatBDT(totals.totalRefunded),
      hint: "Successfully refunded",
      icon: <RotateCcw className="size-5" />,
      tone: "bg-amber-100 text-amber-600",
    },
    {
      label: "Transactions",
      value: totals.count.toLocaleString("en-US"),
      hint: "All payment records",
      icon: <ReceiptText className="size-5" />,
      tone: "bg-secondary/10 text-secondary",
    },
  ];

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Transactions
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Verified Stripe payment records stored in MongoDB, with buyer, seller, order and status
            information.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {loading ? (
          [1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
        ) : (
          summary.map((item) => (
            <Card key={item.label} className="p-5">
              <div className="flex items-center justify-between">
                <span className={`grid size-11 place-items-center rounded-2xl ${item.tone}`}>
                  {item.icon}
                </span>
                <span className="text-[11px] text-muted">{item.hint}</span>
              </div>
              <p className="mt-4 text-2xl font-bold tracking-tight text-primary">{item.value}</p>
              <p className="mt-0.5 text-xs font-medium text-muted">{item.label}</p>
            </Card>
          ))
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
          <CreditCard className="size-4 text-secondary" /> Transaction ledger
        </p>
        <div className="sm:w-52">
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter transactions by status"
          >
            {STATUS_FILTERS.map((value) => (
              <option key={value} value={value}>
                {value === "all" ? "All statuses" : titleCase(value)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="mt-5 overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((i) => (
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
              icon={<CircleDollarSign className="size-6" />}
              title="No transactions found"
              description="No payment records match the selected status. Verified Stripe payments will appear here once buyers pay for orders."
              action={
                status !== "all" ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStatus("all");
                      setPage(1);
                    }}
                  >
                    Show All Statuses
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-3">Transaction</th>
                    <th className="px-5 py-3">Order item</th>
                    <th className="px-5 py-3">Buyer</th>
                    <th className="px-5 py-3">Seller</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.map((payment) => (
                    <tr key={payment._id} className="align-top hover:bg-surface/40">
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-[11px] font-semibold text-primary">
                          {payment.transactionId}
                        </p>
                        <p className="mt-0.5 text-[11px] capitalize text-muted">
                          {titleCase(payment.method || "stripe")}
                        </p>
                      </td>
                      <td className="max-w-[220px] px-5 py-3.5">
                        <p className="truncate text-xs font-medium text-foreground">
                          {payment.order?.snapshot?.title || "Order payment"}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                          {typeof payment.orderId === "string" ? payment.orderId : ""}
                        </p>
                      </td>
                      <td className="max-w-[150px] px-5 py-3.5">
                        <p className="truncate text-xs font-medium text-foreground">
                          {payment.buyer?.name || "Buyer"}
                        </p>
                        <p className="truncate text-[11px] text-muted">{payment.buyer?.email || "—"}</p>
                      </td>
                      <td className="max-w-[150px] px-5 py-3.5">
                        <p className="truncate text-xs font-medium text-foreground">
                          {payment.seller?.businessName || payment.seller?.name || "Seller"}
                        </p>
                        <p className="truncate text-[11px] text-muted">{payment.seller?.email || "—"}</p>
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
            <Pagination
              page={meta.page}
              pages={meta.pages}
              total={meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
