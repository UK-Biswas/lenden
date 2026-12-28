"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  CalendarClock,
  Clock,
  Loader2,
  PowerOff,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import type {
  AdminSellerSubscription,
  AdminSubscriptionsResponse,
} from "@/lib/types";
import { formatBDT, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_FILTERS = ["all", "active", "expired", "free"] as const;

function sellerStatusBadge(seller: AdminSellerSubscription) {
  if (seller.subscriptionStatus === "active") {
    return <Badge variant="success">Premium Active</Badge>;
  }
  if (seller.subscriptionStatus === "expired") {
    return <Badge variant="warning">Premium Expired</Badge>;
  }
  return <Badge variant="secondary">Free Plan</Badge>;
}

export default function AdminSubscriptionsView() {
  const [data, setData] = useState<AdminSubscriptionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [planName, setPlanName] = useState("");
  const [planDescription, setPlanDescription] = useState("");
  const [planPrice, setPlanPrice] = useState("");
  const [planDays, setPlanDays] = useState("");
  const [planActive, setPlanActive] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planError, setPlanError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<AdminSellerSubscription | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<AdminSubscriptionsResponse>("/api/admin/subscriptions", {
        auth: true,
      });
      setData(res);
      const plan = res.plan;
      if (plan) {
        setPlanName(plan.name || "");
        setPlanDescription(plan.description || "");
        setPlanPrice(String(plan.priceBdt ?? ""));
        setPlanDays(String(plan.durationDays ?? ""));
        setPlanActive(plan.isActive !== false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load subscription management");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  const planActiveSaved = data?.plan?.isActive !== false;
  const freeLimit = data?.plan?.freeListingLimit ?? 5;

  const visibleSellers = useMemo(() => {
    const rows = data?.sellers || [];
    const term = search.trim().toLowerCase();
    return rows.filter((seller) => {
      if (statusFilter !== "all" && seller.subscriptionStatus !== statusFilter) return false;
      if (!term) return true;
      return [seller.name, seller.email, seller.businessName, seller.premiumPlanName || ""].some(
        (value) => value.toLowerCase().includes(term)
      );
    });
  }, [data, search, statusFilter]);

  async function savePlan(event: React.FormEvent) {
    event.preventDefault();
    setPlanError("");
    const price = Number(planPrice);
    const days = Number(planDays);
    if (planName.trim().length < 2) {
      setPlanError("Plan name must be at least 2 characters.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setPlanError("Price must be a positive number in BDT.");
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 366) {
      setPlanError("Duration must be a whole number between 1 and 366 days.");
      return;
    }
    setSavingPlan(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/subscriptions/plan", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          name: planName.trim(),
          description: planDescription.trim(),
          priceBdt: price,
          durationDays: days,
          isActive: planActive,
        }),
      });
      toast.success(res.message || "Premium plan settings saved");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : "Could not save premium plan");
    } finally {
      setSavingPlan(false);
    }
  }

  async function applySellerAction(
    seller: AdminSellerSubscription,
    action: "activate" | "extend" | "deactivate"
  ) {
    setActionBusy(seller._id);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/admin/subscriptions/sellers/${seller._id}`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ action }),
        }
      );
      toast.success(res.message || "Seller subscription updated");
      setDeactivateTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update seller subscription");
    } finally {
      setActionBusy(null);
      setDeactivating(false);
    }
  }

  async function confirmDeactivate() {
    if (!deactivateTarget) return;
    setDeactivating(true);
    await applySellerAction(deactivateTarget, "deactivate");
  }

  const stats = data?.stats;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">
            Admin Dashboard
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Subscription Management
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Manage the Seller Premium plan, pricing, availability and seller subscriptions. Free
            sellers can keep up to {freeLimit} active listings; Premium unlocks unlimited active
            listings.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setRefreshKey((k) => k + 1)}
          disabled={loading}
        >
          <RefreshCw /> Refresh
        </Button>
      </div>

      {loading && !data ? (
        <div className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : error && !data ? (
        <div className="mt-6">
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : data ? (
        <>
          {error && (
            <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Total Sellers
                </p>
                <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-secondary">
                  <Users className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-primary">
                {stats?.totalSellers ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Active Premium
                </p>
                <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <BadgeCheck className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-primary">
                {stats?.activePremium ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Expired Premium
                </p>
                <span className="grid size-9 place-items-center rounded-xl bg-amber-50 text-amber-700">
                  <Clock className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-primary">
                {stats?.expiredPremium ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Free Plan Sellers
                </p>
                <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-secondary">
                  <Store className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-primary">
                {stats?.freeSellers ?? 0}
              </p>
            </Card>
          </div>

          <Card className="mt-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-secondary" />
                <h2 className="text-sm font-bold text-primary">Premium Plan Settings</h2>
              </div>
              <Badge variant={planActiveSaved ? "success" : "danger"}>
                {planActiveSaved ? "Plan Active" : "Plan Disabled"}
              </Badge>
            </div>
            <form onSubmit={savePlan} className="grid gap-5 p-4 sm:p-5 lg:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="plan-name">Plan name</Label>
                  <Input
                    id="plan-name"
                    value={planName}
                    onChange={(event) => setPlanName(event.target.value)}
                    maxLength={80}
                    placeholder="Bechedaw Seller Premium"
                  />
                </div>
                <div>
                  <Label htmlFor="plan-description">Plan description</Label>
                  <Textarea
                    id="plan-description"
                    value={planDescription}
                    onChange={(event) => setPlanDescription(event.target.value)}
                    maxLength={500}
                    placeholder="Shown to sellers on Stripe Checkout and the Subscription page."
                  />
                </div>
              </div>
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="plan-price">Price (BDT)</Label>
                    <Input
                      id="plan-price"
                      type="number"
                      min="1"
                      max="10000000"
                      step="0.01"
                      value={planPrice}
                      onChange={(event) => setPlanPrice(event.target.value)}
                    />
                    <p className="mt-1.5 text-[11px] text-muted">
                      Charged through Stripe Checkout: {formatBDT(Number(planPrice) || 0)} per
                      purchase.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="plan-days">Duration (days)</Label>
                    <Input
                      id="plan-days"
                      type="number"
                      min="1"
                      max="366"
                      step="1"
                      value={planDays}
                      onChange={(event) => setPlanDays(event.target.value)}
                    />
                    <p className="mt-1.5 text-[11px] text-muted">
                      Whole days added on payment, admin activation or extension.
                    </p>
                  </div>
                </div>
                <div>
                  <Label htmlFor="plan-status">Availability</Label>
                  <Select
                    id="plan-status"
                    value={planActive ? "active" : "inactive"}
                    onChange={(event) => setPlanActive(event.target.value === "active")}
                  >
                    <option value="active">Active — sellers can buy Premium</option>
                    <option value="inactive">Inactive — hide upgrades and block grants</option>
                  </Select>
                </div>
                {!planActive && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                    Inactive plans hide Premium checkout for sellers, and admins cannot activate or
                    extend Premium until the plan is saved as Active.
                  </p>
                )}
                {planError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {planError}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] leading-4 text-muted">
                    Free plan enforcement: maximum {freeLimit} active listings per seller
                    (backend-enforced).
                  </p>
                  <Button type="submit" variant="secondary" disabled={savingPlan}>
                    {savingPlan ? <Loader2 className="animate-spin" /> : <Save />}
                    {savingPlan ? "Saving..." : "Save Plan Settings"}
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          <Card className="mt-6 overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-border bg-surface/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-primary">Seller Subscriptions</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Search sellers to activate, extend or revoke Premium. Deactivating Premium keeps
                  the 5 oldest active listings live and deactivates extras without deleting them.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search sellers by name, email or business"
                    className="pl-9"
                    aria-label="Search sellers"
                  />
                </div>
                <div className="sm:w-40">
                  <Select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter sellers by subscription status"
                  >
                    {STATUS_FILTERS.map((value) => (
                      <option key={value} value={value}>
                        {value === "all"
                          ? "All statuses"
                          : value === "active"
                            ? "Premium Active"
                            : value === "expired"
                              ? "Premium Expired"
                              : "Free Plan"}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            {!planActiveSaved && (
              <p className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 sm:px-5">
                The Premium plan is currently disabled. Activate or extend actions are unavailable
                until you enable and save the plan above.
              </p>
            )}

            {visibleSellers.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Store className="size-6" />}
                  title={
                    (data.sellers || []).length === 0
                      ? "No seller accounts yet"
                      : "No sellers match this view"
                  }
                  description={
                    (data.sellers || []).length === 0
                      ? "Once users are approved as sellers, their subscription status will appear here."
                      : "Try clearing the search or choosing a different subscription status."
                  }
                  action={
                    (data.sellers || []).length > 0 &&
                    (search || statusFilter !== "all") ? (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSearch("");
                          setStatusFilter("all");
                        }}
                      >
                        Clear Filters
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-5 py-3">Seller</th>
                      <th className="px-5 py-3">Subscription</th>
                      <th className="px-5 py-3">Premium Until</th>
                      <th className="px-5 py-3">Active Listings</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleSellers.map((seller) => {
                      const busy = actionBusy === seller._id;
                      const grantDisabled = busy || !planActiveSaved;
                      return (
                        <tr key={seller._id} className="align-middle hover:bg-surface/50">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-primary">{seller.name || "—"}</p>
                            <p className="mt-0.5 text-xs text-muted">{seller.email}</p>
                            {seller.businessName && (
                              <p className="mt-0.5 text-[11px] text-muted">{seller.businessName}</p>
                            )}
                            {seller.isBanned && (
                              <Badge variant="danger" className="mt-1.5">
                                Banned
                              </Badge>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              {sellerStatusBadge(seller)}
                              {seller.subscriptionStatus !== "free" && (
                                <span className="text-[11px] text-muted">
                                  {seller.premiumPlanName || data.plan.name}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col gap-0.5 text-xs">
                              <span className="font-semibold text-foreground">
                                {seller.premiumUntil ? formatDate(seller.premiumUntil, true) : "—"}
                              </span>
                              {seller.premiumStartedAt && (
                                <span className="text-muted">
                                  Started {formatDate(seller.premiumStartedAt)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col gap-0.5 text-xs">
                              <span className="font-semibold text-foreground">
                                {seller.activeListings} active
                                {!seller.premiumActive && ` / ${seller.freeListingLimit}`}
                              </span>
                              <span className="text-muted">
                                {seller.inactiveListings} deactivated · {seller.totalListings} total
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap justify-end gap-2">
                              {seller.premiumActive ? (
                                <>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={grantDisabled}
                                    onClick={() => applySellerAction(seller, "extend")}
                                    title={
                                      planActiveSaved
                                        ? `Extend by ${data.plan.durationDays} days`
                                        : "Enable the Premium plan first"
                                    }
                                  >
                                    {busy ? <Loader2 className="animate-spin" /> : <Clock />}
                                    Extend {data.plan.durationDays}d
                                  </Button>
                                  <Button
                                    variant="destructive-outline"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => setDeactivateTarget(seller)}
                                  >
                                    <PowerOff /> Deactivate
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={grantDisabled}
                                  onClick={() => applySellerAction(seller, "activate")}
                                  title={
                                    planActiveSaved
                                      ? `Activate for ${data.plan.durationDays} days at the current plan settings`
                                      : "Enable the Premium plan first"
                                  }
                                >
                                  {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                                  Activate {data.plan.durationDays}d
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-muted">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0" />
            <p>
              When Premium expires or is deactivated, each affected seller automatically keeps their
              5 oldest active listings live. Any extra listings are deactivated (not deleted) and
              remain saved in the seller&apos;s dashboard.
            </p>
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => {
          if (!deactivating) setDeactivateTarget(null);
        }}
        onConfirm={confirmDeactivate}
        title="Deactivate Premium subscription?"
        description={
          deactivateTarget
            ? `Move ${deactivateTarget.name} to the Free plan? Only their 5 oldest active listings will stay live; extra listings are deactivated and remain saved.`
            : ""
        }
        confirmLabel="Deactivate Premium"
        danger
        loading={deactivating || actionBusy === deactivateTarget?._id}
      />
    </div>
  );
}
