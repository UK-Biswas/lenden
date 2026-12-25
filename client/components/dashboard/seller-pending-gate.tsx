"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, RefreshCw, ShieldAlert, Store, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDate, titleCase } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/states";

interface Application {
  _id: string;
  businessName: string;
  businessDescription: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export default function SellerPendingGate({ status }: { status?: string | null }) {
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ application: Application | null }>("/api/seller-applications/me", {
        auth: true,
      });
      setApplication(res.application || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load seller application status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const suspended = status === "suspended";

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Seller Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            {suspended ? "Seller account suspended" : "Seller account pending approval"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            {suspended
              ? "Your seller access has been suspended by an administrator. Your listings are hidden from the marketplace while suspended."
              : "Only approved sellers can access the full seller dashboard. Submit your verification details so an administrator can review your account."}
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh Status
        </Button>
      </div>

      <Card className="mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <span
            className={`grid size-12 place-items-center rounded-2xl ${
              suspended ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
            }`}
          >
            {suspended ? <XCircle className="size-6" /> : <Clock className="size-6" />}
          </span>
          <Badge variant={suspended ? "danger" : "warning"}>
            {titleCase(status || "pending")}
          </Badge>
        </div>

        {application ? (
          <div className="mt-5 rounded-xl border border-border bg-surface/60 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-primary">{application.businessName}</p>
              <Badge variant={application.status === "rejected" ? "danger" : "warning"}>
                Application {titleCase(application.status)}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs leading-5 text-muted">{application.businessDescription}</p>
            <p className="mt-2 text-[11px] text-muted">
              Submitted {formatDate(application.createdAt, true)}
            </p>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-dashed border-border bg-surface/60 p-4 text-sm leading-6 text-muted">
            {suspended
              ? "No seller application is attached to this account. Contact support if you believe this suspension is a mistake."
              : "You have not submitted your seller verification yet. Complete the application form to enter the admin review queue."}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {!suspended && application?.status !== "pending" && (
            <Link href="/dashboard/user/become-seller">
              <Button variant="secondary">
                <Store /> {application?.status === "rejected" ? "Reapply as Seller" : "Complete Verification"}
                <ArrowRight />
              </Button>
            </Link>
          )}
          <Link href="/">
            <Button variant="outline">Back to Marketplace</Button>
          </Link>
        </div>

        {!suspended && (
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
            Once an admin approves your application, this dashboard unlocks automatically. Refresh the
            status after approval.
          </p>
        )}
      </Card>
    </div>
  );
}
