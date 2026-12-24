import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import SellerPendingGate from "@/components/dashboard/seller-pending-gate";

export const dynamic = "force-dynamic";

export default async function SellerLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login?redirect=/dashboard/seller");
  const user = session.user as { role?: string; sellerStatus?: string | null };
  if (user.role !== "seller") redirect("/unauthorized");
  if (user.sellerStatus !== "approved") {
    return <SellerPendingGate status={user.sellerStatus} />;
  }
  return <>{children}</>;
}
