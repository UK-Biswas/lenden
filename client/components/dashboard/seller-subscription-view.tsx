"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Payment, SubscriptionStatus, User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function SellerSubscriptionView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState("");
  const verifiedSessionRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await apiFetch<{ user: User }>("/api/users/me", { auth: true });
      setUser(me.user);
      if (me.user.role === "seller" && me.user.sellerStatus === "approved") {
        const [subscriptionRes, paymentsRes] = await Promise.all([
          apiFetch<SubscriptionStatus>("/api/seller/subscription", { auth: true }),
          apiFetch<{ items: Payment[] }>("/api/seller/payments", { auth: true }),
        ]);
        setSubscription(subscriptionRes);
        setPayments(paymentsRes.items || []);
      } else {
        setSubscription(null);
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

  const verifySession = useCallback(
    async (sessionId: string) => {
      setVerifying(true);
      setVerifyMessage("");
      try {
        const res = await apiFetch<{ paid: boolean; active: boolean; message?: string }>(
          "/api/seller/subscription/verify",
          {
            method: "POST",
            auth: true,
            body: JSON.stringify({ sessionId }),
          }
        );
        if (res.paid && res.active) {
          toast.success("Premium subscription activated");
          setRefreshKey((k) => k + 1);
          router.replace("/dashboard/seller/subscription", { scroll: false });
        } else {
          setVerifyMessage(
            res.message || "Premium payment is not confirmed yet. Please wait a moment and retry."
          );
        }
      } catch (err) {
        setVerifyMessage(
          err instanceof Error ? err.message : "Could not verify your Premium payment"
        );
      } finally {
        setVerifying(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const sessionId = searchParams.get("premium_session_id");
    const cancelled = searchParams.get("premium_cancelled");
    if (cancelled) {
      toast.message("Premium checkout cancelled. You have not been charged.");
      router.replace("/dashboard/seller/subscription", { scroll: false });
      return;
    }
    if (sessionId && verifiedSessionRef.current !== sessionId) {
      verifiedSessionRef.current = sessionId;
      verifySession(sessionId);
    }
  }, [router, searchParams, verifySession]);

  async function startCheckout() {
    setCheckoutLoading(true);
    setCheckoutError("");
    try {
      const res = await apiFetch<{ url?: string }>("/api/seller/subscription/checkout", {
        method: "POST",
        auth: true,
        body: JSON.stringify({}),
      });
      if (!res.url) throw new Error("Stripe checkout URL was not returned");
      window.location.href = res.url;
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Could not start Premium checkout");
      setCheckoutLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-5 lg:grid-cols-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-64 rounded-2xl lg:col-span-1" />
          ))}
          <Skeleton className="h-64 rounded-2xl lg:col-span-1" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !user) {
    return (
      <ErrorState
        message={error || "Subscription details unavailable"}
        onRetry={() => setRefreshKey((k) => k + 1)}
      />
    );
  }

  const approved = user.role === "seller" && user.sellerStatus === "approved";
  const paidTotal = payments
    .filter((payment) => payment.status === "paid")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const premiumActive = Boolean(subscription?.premiumActive);
  const planName = subscription?.planName || "Bechedaw Seller Premium";
  const planActive = subscription?.planActive !== false;
  const price = subscription?.priceBdt ?? 500;
  const durationDays = subscription?.durationDays ?? 30;
  const published = subscription?.publishedListings ?? 0;
  const activeListings = subscription?.activeListings ?? published;
  const inactiveListings = subscription?.inactiveListings ?? 0;
  const pendingListings = Math.max(0, published - activeListings);
  const freeLimit = subscription?.freeListingLimit ?? 5;
  const remainingFree = subscription?.remainingFree ?? Math.max(0, freeLimit - published);
  const canPublish = subscription?.canPublish ?? false;
  const usagePercent = Math.min(100, Math.round((published / Math.max(1, freeLimit)) * 100));
  const stripeConfigured = subscription?.stripeConfigured ?? false;
  const canCheckout = stripeConfigured && planActive;
  const pendingSessionId = searchParams.get("premium_session_id");

  const perks = [
    {
      icon: <Store className="size-5" />,
      title: premiumActive ? "Unlimited active listings" : `${freeLimit} active listings`,
      text: premiumActive
        ? "Your Premium plan lets you keep unlimited active listings while it is active. Deactivated listings stay saved and can be activated again anytime."
        : `Free sellers can keep up to ${freeLimit} active listings (pending approvals hold a slot until reviewed). Deactivated listings stay saved and do not use an active slot.`,
    },
    {
      icon: <ShieldCheck className="size-5" />,
      title: "Verified seller badge",
      text: "Approved sellers are marked as verified, building trust with buyers on every listing.",
    },
    {
      icon: <BadgeCheck className="size-5" />,
      title: "Order management",
      text: "Confirm paid orders, mark shipments and confirm deliveries from one seller dashboard.",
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
            Track your listing allowance and upgrade to Bechedaw Seller Premium for unlimited listings.
          </p>
        </div>
        <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </div>

      {(verifying || verifyMessage) && (
        <div
          className={`mt-5 flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between ${
            verifyMessage
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-sky-200 bg-sky-50 text-sky-800"
          }`}
        >
          <p className="flex items-start gap-2">
            {verifying ? (
              <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />
            ) : (
              <CalendarClock className="mt-0.5 size-4 shrink-0" />
            )}
            <span>
              {verifying
                ? "Verifying your Premium payment with Stripe..."
                : verifyMessage}
            </span>
          </p>
          {!verifying && pendingSessionId && (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => verifySession(pendingSessionId)}
            >
              Retry Verification
            </Button>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <Card className="relative overflow-hidden bg-primary p-6 text-white lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-secondary/40 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-accent">
                {premiumActive ? <Sparkles className="size-3.5" /> : <Store className="size-3.5" />}
                {premiumActive ? planName : "Free Plan"}
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                {!approved
                  ? "Activation pending approval"
                  : premiumActive
                    ? "Premium is active"
                    : remainingFree > 0
                      ? `${remainingFree} free listing slot${remainingFree === 1 ? "" : "s"} remaining`
                      : "Free listing limit reached"}
              </h2>
              {!approved ? (
                <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
                  Complete your seller verification and wait for an administrator to approve your
                  account. Once approved, you can have up to {freeLimit} active listings for free.
                </p>
              ) : (
                <>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
                    {premiumActive
                      ? `You can have unlimited active listings while your ${planName} plan is active${
                          subscription?.premiumUntil ? ` until ${formatDate(subscription.premiumUntil)}` : ""
                        }.`
                      : `You are using ${published} of ${freeLimit} free listing slots (${activeListings} active${
                          pendingListings > 0 ? `, ${pendingListings} pending approval` : ""
                        }${inactiveListings > 0 ? `, ${inactiveListings} deactivated` : ""}). Free sellers can keep up to ${freeLimit} active listings. Deactivate a listing to free a slot, or upgrade to Premium for unlimited active listings.`}
                  </p>
                  {!premiumActive && (
                    <div className="mt-4 max-w-md">
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/60">
                        <span>Listing slots used</span>
                        <span>{published} / {freeLimit}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${usagePercent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
              <div className="mt-5 flex flex-wrap gap-2.5">
                {approved && (
                  <Button
                    variant="accent"
                    onClick={startCheckout}
                    disabled={checkoutLoading || !canCheckout || verifying}
                  >
                    {checkoutLoading ? <Loader2 className="animate-spin" /> : <CreditCard />}
                    {checkoutLoading
                      ? "Redirecting to Stripe..."
                      : !planActive
                        ? "Premium plan unavailable"
                        : premiumActive
                          ? `Extend Premium — ${formatBDT(price)}`
                          : `Upgrade to Premium — ${formatBDT(price)}`}
                  </Button>
                )}
                {approved && (
                  <Link href="/dashboard/seller/listings/create">
                    <Button
                      variant="outline"
                      className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                      disabled={!canPublish}
                    >
                      Add Product
                    </Button>
                  </Link>
                )}
                {approved && (
                  <Link href="/dashboard/seller/manage">
                    <Button
                      variant="outline"
                      className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    >
                      Manage Listings
                    </Button>
                  </Link>
                )}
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
              {approved && !planActive && (
                <p className="mt-3 text-xs leading-5 text-amber-200">
                  Premium upgrades are temporarily unavailable. Contact support@lenden.com for help.
                </p>
              )}
              {approved && planActive && !stripeConfigured && (
                <p className="mt-3 text-xs leading-5 text-amber-200">
                  Stripe payments are not configured on the server. Contact support@lenden.com to
                  upgrade.
                </p>
              )}
              {checkoutError && (
                <p className="mt-3 rounded-xl border border-red-300/40 bg-red-500/20 px-3 py-2 text-xs text-red-100">
                  {checkoutError}
                </p>
              )}
              {approved && planActive && (
                <p className="mt-3 text-xs leading-5 text-white/55">
                  {formatBDT(price)} for {durationDays} days, paid securely through Stripe Checkout.
                  Your plan extends from the current expiry date when Premium is still active.
                </p>
              )}
            </div>
            <div className="shrink-0 rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Plan</p>
              <p className="mt-1.5 text-lg font-bold text-accent">
                {approved ? (premiumActive ? "Premium" : "Free") : titleCase(user.sellerStatus || "Pending")}
              </p>
              {premiumActive && subscription?.premiumUntil && (
                <p className="mt-1 max-w-[130px] text-[11px] leading-4 text-white/60">
                  Active until {formatDate(subscription.premiumUntil)}
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-secondary">
            <CreditCard className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-primary">Account summary</h2>
          <div className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Approval status</span>
              <span className="font-semibold text-primary">
                {approved ? "Active" : titleCase(user.sellerStatus || "Pending")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Subscription plan</span>
              <span className="font-semibold text-primary">
                {approved ? (premiumActive ? "Premium" : "Free") : "Unavailable"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Premium until</span>
              <span className="font-semibold text-primary">
                {premiumActive && subscription?.premiumUntil
                  ? formatDate(subscription.premiumUntil)
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Active listings</span>
              <span className="font-semibold text-primary">
                {approved
                  ? `${activeListings}${premiumActive ? " (unlimited)" : ` / ${freeLimit}`}`
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Pending approval</span>
              <span className="font-semibold text-primary">
                {approved ? pendingListings : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Deactivated (saved)</span>
              <span className="font-semibold text-primary">
                {approved ? inactiveListings : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Transactions</span>
              <span className="font-semibold text-primary">{payments.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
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
            <div
              key={perk.title}
              className="flex items-start gap-3 rounded-2xl border border-border bg-surface/50 p-4"
            >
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
