"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { ordersPathForRole } from "@/lib/roles";
import { formatBDT } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type VerifyState = "verifying" | "paid" | "pending" | "error";

export function PaymentSuccess() {
  const searchParams = useSearchParams();
  const { data: session } = authClient.useSession();
  const ordersPath = ordersPathForRole((session?.user as { role?: string } | undefined)?.role);
  const orderId = searchParams.get("orderId") || "";
  const sessionId = searchParams.get("session_id") || "";

  const [state, setState] = useState<VerifyState>("verifying");
  const [message, setMessage] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);

  const verify = useCallback(async () => {
    if (!orderId || !sessionId) {
      setState("error");
      setMessage("Missing payment reference in the return URL. If you were charged, check your orders.");
      return;
    }
    setState("verifying");
    setMessage("");
    try {
      const res = await apiFetch<{
        paid: boolean;
        order?: { amount?: number; status?: string };
        paymentStatus?: string;
        message?: string;
      }>("/api/payments/verify", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ orderId, sessionId }),
      });
      if (res.paid) {
        setState("paid");
        setAmount(res.order?.amount ?? null);
        return;
      }
      if (res.paymentStatus === "failed") {
        setState("error");
        setMessage("Your payment was not completed. Return to the order to retry payment.");
        return;
      }
      setState("pending");
      setMessage(res.message || "Payment has not been confirmed yet.");
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "We could not verify your payment.");
    }
  }, [orderId, sessionId]);

  useEffect(() => {
    Promise.resolve().then(verify);
  }, [verify, attempt]);

  return (
    <div className="container-page py-14 sm:py-20">
      <Card className="mx-auto max-w-xl p-7 text-center sm:p-10">
        {state === "verifying" && (
          <>
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-surface-2 text-secondary">
              <Loader2 className="size-8 animate-spin" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-primary">Verifying your payment</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              Please wait while we confirm the payment securely with Stripe. Do not close this page.
            </p>
          </>
        )}

        {state === "paid" && (
          <>
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="size-8" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-primary">Payment successful</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              Your payment has been verified by the Bechedaw server. Your order is now paid and confirmed, and the seller will prepare it for delivery.
            </p>
            <div className="mx-auto mt-6 max-w-sm rounded-xl border border-border bg-surface p-4 text-left text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">Amount paid</span>
                <span className="text-lg font-bold text-primary">
                  {amount !== null ? formatBDT(amount) : "Confirmed"}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2">
                <span className="text-muted">Order ID</span>
                <span className="font-mono text-xs text-foreground">{orderId}</span>
              </div>
            </div>
            <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href={ordersPath}>
                <Button variant="secondary">
                  View My Orders <ArrowRight />
                </Button>
              </Link>
              <Link href="/listings">
                <Button variant="outline">Continue Shopping</Button>
              </Link>
            </div>
          </>
        )}

        {state === "pending" && (
          <>
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-amber-100 text-amber-600">
              <Clock className="size-8" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-primary">Payment is processing</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {message} Stripe may still be finalizing the payment. As soon as it completes, our
              webhook updates your order automatically.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw /> Check Again
              </Button>
              <Link href={ordersPath}>
                <Button variant="outline">Go to My Orders</Button>
              </Link>
            </div>
          </>
        )}

        {state === "error" && (
          <>
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-red-100 text-red-600">
              <XCircle className="size-8" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-primary">We could not verify payment</h1>
            <p className="mt-2 text-sm leading-6 text-muted">{message}</p>
            <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw /> Try Again
              </Button>
              <Link href={orderId ? `/checkout/${orderId}` : ordersPath}>
                <Button variant="outline">Back to Order</Button>
              </Link>
            </div>
            <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="size-4 text-secondary" /> Payments are only accepted after server verification.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

export function PaymentCancel() {
  const searchParams = useSearchParams();
  const { data: session } = authClient.useSession();
  const ordersPath = ordersPathForRole((session?.user as { role?: string } | undefined)?.role);
  const orderId = searchParams.get("orderId") || "";

  return (
    <div className="container-page py-14 sm:py-20">
      <Card className="mx-auto max-w-xl p-7 text-center sm:p-10">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-amber-100 text-amber-600">
          <CreditCard className="size-8" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-primary">Checkout cancelled</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          No payment was taken. Your purchase request is still waiting for payment unless you cancel it
          from checkout.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          {orderId ? (
            <Link href={`/checkout/${orderId}`}>
              <Button variant="secondary">
                Return to Checkout <ArrowRight />
              </Button>
            </Link>
          ) : null}
          <Link href={ordersPath}>
            <Button variant="outline">View My Orders</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
