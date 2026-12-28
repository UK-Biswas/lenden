"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  Pencil,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { ordersPathForRole } from "@/lib/roles";
import { CONDITION_LABELS, formatBDT, formatDate, statusTone, titleCase } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

function isValidPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return /^[0-9+\-\s()]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

export default function CheckoutView({ orderId }: { orderId: string }) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const ordersPath = ordersPathForRole((session?.user as { role?: string } | undefined)?.role);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [codPlacing, setCodPlacing] = useState(false);
  const [codError, setCodError] = useState("");
  const [addressOpen, setAddressOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ order: Order }>(`/api/orders/${orderId}`, { auth: true });
      setOrder(res.order);
      setAddress(res.order.shippingAddress || "");
      setPhone(res.order.shippingPhone || res.order.buyer?.phone || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load order");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  async function startPayment() {
    setPaying(true);
    setPayError("");
    try {
      const res = await apiFetch<{ url?: string; paid?: boolean; message?: string }>(
        "/api/payments/checkout",
        { method: "POST", auth: true, body: JSON.stringify({ orderId }) }
      );
      if (res.url) {
        window.location.href = res.url;
        return;
      }
      if (res.paid) {
        toast.success(res.message || "Payment already completed");
        setRefreshKey((k) => k + 1);
      }
      setPaying(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start checkout";
      setPayError(message);
      toast.error(message);
      setPaying(false);
    }
  }

  async function placeCodOrder() {
    if (paying || codPlacing || !order?.shippingPhone) return;
    setCodPlacing(true);
    setCodError("");
    setPayError("");
    try {
      const res = await apiFetch<{ message?: string; order?: Order; existing?: boolean }>(
        `/api/orders/${orderId}/payment-method`,
        { method: "PATCH", auth: true, body: JSON.stringify({ paymentMethod: "cod" }) }
      );
      toast.success(res.message || "Cash on Delivery order placed");
      if (res.order?.paymentMethod === "cod" && res.order.paymentStatus === "unpaid") {
        router.push(ordersPath);
        return;
      }
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setCodError(err instanceof Error ? err.message : "Could not place Cash on Delivery order");
    } finally {
      setCodPlacing(false);
    }
  }

  async function saveAddress(event: React.FormEvent) {
    event.preventDefault();
    if (address.trim().length < 10) {
      setAddressError("Shipping address must be at least 10 characters.");
      return;
    }
    if (!isValidPhone(phone.trim())) {
      setAddressError("Enter a valid mobile number (7 to 15 digits).");
      return;
    }
    setSavingAddress(true);
    setAddressError("");
    try {
      await apiFetch(`/api/orders/${orderId}/shipping`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ shippingAddress: address.trim(), shippingPhone: phone.trim() }),
      });
      toast.success("Shipping details updated");
      setAddressOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : "Could not update shipping details");
    } finally {
      setSavingAddress(false);
    }
  }

  async function cancelOrder() {
    setCancelling(true);
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ status: "cancelled" }),
      });
      toast.success("Order cancelled");
      setCancelOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel order");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-10">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container-page py-16">
        <ErrorState message={error || "Order not found"} onRetry={() => setRefreshKey((k) => k + 1)} />
        <div className="mt-5 text-center">
          <Link href={ordersPath}>
            <Button variant="outline">Back to My Orders</Button>
          </Link>
        </div>
      </div>
    );
  }

  const snapshot = order.snapshot;
  const image = snapshot?.images?.[0] || order.listing?.images?.[0];
  const isCod = order.paymentMethod === "cod";
  const isUnpaidPending = order.status === "pending" && order.paymentStatus === "unpaid";
  const isFailedPending = order.status === "pending" && order.paymentStatus === "failed";
  const isPayable = order.status === "pending" && !isCod && (isUnpaidPending || isFailedPending);
  const isPaid = order.paymentStatus === "paid";
  const isClosed = ["cancelled", "refunded"].includes(order.status) || order.paymentStatus === "refunded";
  const isCodActive = isCod && !isPaid && !isClosed;
  const canEditShipping = order.status === "pending" && order.paymentStatus === "unpaid";

  return (
    <div className="container-page py-8 sm:py-12">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-secondary cursor-pointer"
      >
        <ArrowLeft className="size-4" /> Back
      </button>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Secure checkout</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Order Payment
          </h1>
          <p className="mt-2 text-sm text-muted">
            Order ID: <span className="font-mono text-xs text-foreground">{order._id}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={statusTone(order.status)}>{titleCase(order.status)}</Badge>
          <Badge variant={statusTone(order.paymentStatus)}>
            Payment: {titleCase(order.paymentStatus)}
          </Badge>
          {isCod && <Badge variant="outline">Cash on Delivery</Badge>}
          {order.paymentMethod === "stripe" && <Badge variant="outline">Online Payment</Badge>}
        </div>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary">Order summary</h2>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row">
              <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl bg-surface-2 sm:w-40">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt={snapshot?.title || "Order item"} className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center text-muted">
                    <Package className="size-7" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-primary">
                  {snapshot?.title || order.listing?.title || "Item"}
                </h3>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
                  {snapshot?.condition && (
                    <Badge variant="outline">
                      {CONDITION_LABELS[snapshot.condition] || snapshot.condition}
                    </Badge>
                  )}
                  {snapshot?.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" /> {snapshot.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3.5" /> {formatDate(order.createdAt)}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-sm text-muted">Item total</span>
                  <span className="text-xl font-bold text-primary">{formatBDT(order.amount)}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  The payable amount is read from this order on the server. Bechedaw does not accept
                  payment for cancelled, refunded or already paid orders.
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-primary">Shipping details</h2>
                <p className="mt-2 max-w-md whitespace-pre-line text-sm leading-6 text-muted">
                  {order.shippingAddress}
                </p>
                <p className="mt-2 text-sm text-muted">
                  Mobile:{" "}
                  <span className="font-semibold text-foreground">
                    {order.shippingPhone || "Not provided"}
                  </span>
                </p>
              </div>
              {canEditShipping && (
                <Button variant="outline" size="sm" onClick={() => setAddressOpen(true)}>
                  <Pencil /> Edit
                </Button>
              )}
            </div>
            <div className="mt-5 border-t border-border pt-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Seller</p>
              <p className="mt-1.5 font-semibold text-primary">
                {order.seller?.businessName || order.seller?.name || "Bechedaw Seller"}
              </p>
              {order.seller?.email && <p className="text-xs text-muted">{order.seller.email}</p>}
            </div>
          </Card>

          {order.timeline && order.timeline.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-base font-semibold text-primary">Order timeline</h2>
              <ol className="mt-4 space-y-4">
                {order.timeline.map((step, index) => (
                  <li key={`${step.status}-${index}`} className="flex gap-3">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-secondary">
                      <Clock className="size-3.5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-primary">{titleCase(step.status)}</p>
                      {step.note && <p className="text-xs text-muted">{step.note}</p>}
                      <p className="mt-0.5 text-[11px] text-muted">{formatDate(step.at, true)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>

        <Card className="p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-primary">Payment</h2>

          {isPaid && !isCod && (
            <div className="mt-4">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Payment confirmed</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-700">
                    Your payment was verified by the server. Your order is paid and confirmed; the
                    seller will prepare it for shipment.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <Link href={ordersPath} className="block">
                  <Button variant="secondary" className="w-full">View My Orders</Button>
                </Link>
              </div>
            </div>
          )}

          {isCod && isPaid && (
            <div className="mt-4">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Cash on Delivery payment collected</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-700">
                    This order was paid in cash when it was delivered. Your order is paid and shown
                    in your order history.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <Link href={ordersPath} className="block">
                  <Button variant="secondary" className="w-full">View My Orders</Button>
                </Link>
              </div>
            </div>
          )}

          {isCodActive && (
            <>
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-secondary/25 bg-secondary/5 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-secondary">
                  <Banknote className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">Cash on Delivery selected</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {order.status === "pending" && "Your COD order is placed. "}
                    Pay <span className="font-semibold text-foreground">{formatBDT(order.amount)}</span>{" "}
                    in cash when your order is delivered. No online payment is needed.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <Link href={ordersPath} className="block">
                  <Button variant="secondary" className="w-full">View My Orders</Button>
                </Link>
                {order.status === "pending" && (
                  <Button
                    variant="destructive-outline"
                    className="w-full"
                    onClick={() => setCancelOpen(true)}
                    disabled={codPlacing || paying}
                  >
                    Cancel Purchase Request
                  </Button>
                )}
              </div>
            </>
          )}

          {!isPaid && isPayable && (
            <>
              {isFailedPending && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  <p>
                    Your previous payment attempt did not complete. Retry online payment below, or
                    cancel this order if you no longer want it.
                  </p>
                </div>
              )}
              {!order.shippingPhone && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  <p>Add a mobile number to your shipping details before continuing.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => setAddressOpen(true)}
                  >
                    Add Mobile Number
                  </Button>
                </div>
              )}
              <div className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Amount due</span>
                  <span className="text-2xl font-bold text-primary">{formatBDT(order.amount)}</span>
                </div>
              </div>

              {payError && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <p>{payError}</p>
                </div>
              )}
              {codError && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <p>{codError}</p>
                </div>
              )}

              <div className={isUnpaidPending ? "mt-4 grid grid-cols-2 gap-2.5" : "mt-4 grid gap-2.5"}>
                <Button
                  variant="secondary"
                  className="w-full px-2 text-xs sm:px-3 sm:text-sm"
                  onClick={startPayment}
                  disabled={paying || codPlacing || !order.shippingPhone}
                >
                  {paying ? <Loader2 className="animate-spin" /> : <CreditCard />}
                  {isFailedPending ? "Retry Payment" : "Pay Now"}
                </Button>
                {isUnpaidPending && (
                  <Button
                    variant="secondary"
                    className="w-full px-2 text-xs sm:px-3 sm:text-sm"
                    onClick={placeCodOrder}
                    disabled={codPlacing || paying || !order.shippingPhone}
                  >
                    {codPlacing ? <Loader2 className="animate-spin" /> : <Banknote />}
                    Cash on Delivery
                  </Button>
                )}
              </div>
              <Button
                variant="destructive-outline"
                className="mt-2.5 w-full"
                onClick={() => setCancelOpen(true)}
                disabled={paying || codPlacing}
              >
                Cancel Purchase Request
              </Button>
            </>
          )}

          {isClosed && !isPaid && (
            <div className="mt-4">
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
                <XCircle className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">This order is closed</p>
                  <p className="mt-1 text-xs leading-5 text-red-700">
                    Payment cannot be started for a cancelled or refunded order. Return to your
                    orders to review available actions.
                  </p>
                </div>
              </div>
              <Link href={ordersPath} className="mt-4 block">
                <Button variant="secondary" className="w-full">View My Orders</Button>
              </Link>
            </div>
          )}

          {isPaid && order.status === "refunded" && (
            <p className="mt-4 rounded-xl border border-border bg-surface p-3 text-xs text-muted">
              This order was refunded by an administrator.
            </p>
          )}
        </Card>
      </div>

      <Modal
        open={addressOpen}
        onClose={() => !savingAddress && setAddressOpen(false)}
        title="Edit shipping details"
        description="You can update the address and mobile number while the order is still awaiting payment."
      >
        <form onSubmit={saveAddress} className="space-y-4">
          <div>
            <Label htmlFor="checkout-address">Shipping address</Label>
            <Textarea
              id="checkout-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              rows={4}
              required
            />
          </div>
          <div>
            <Label htmlFor="checkout-phone">Mobile number</Label>
            <Input
              id="checkout-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="e.g. +8801712345678"
              maxLength={30}
              required
            />
          </div>
          {addressError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {addressError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddressOpen(false)} disabled={savingAddress}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={savingAddress}>
              {savingAddress ? "Saving..." : "Save Details"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => !cancelling && setCancelOpen(false)}
        onConfirm={cancelOrder}
        title="Cancel this purchase request?"
        description="This will cancel the unpaid order. You can place a new purchase request later if the listing is still available."
        confirmLabel="Cancel Order"
        danger
        loading={cancelling}
      />
    </div>
  );
}
