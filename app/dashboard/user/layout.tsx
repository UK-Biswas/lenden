import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function BuyerLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login?redirect=/dashboard/user");
  const user = session.user as { role?: string; sellerStatus?: string | null };
  // Pending sellers are allowed here so they can complete seller verification.
  const isBuyer = user.role === "user";
  const isPendingSeller = user.role === "seller" && user.sellerStatus !== "approved";
  if (!isBuyer && !isPendingSeller) redirect("/unauthorized");
  return <>{children}</>;
}
