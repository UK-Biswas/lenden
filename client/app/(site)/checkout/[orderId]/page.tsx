import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import CheckoutView from "@/components/payments/checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your secure Stripe payment on Bechedaw.com.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(`/login?redirect=${encodeURIComponent(`/checkout/${orderId}`)}`);
  return <CheckoutView orderId={orderId} />;
}
