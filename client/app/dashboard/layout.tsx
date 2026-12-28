import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import DashboardShell, { type DashboardUser } from "@/components/dashboard/dashboard-shell";
import BannedNotice from "@/components/dashboard/banned-notice";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login?redirect=/dashboard");

  const raw = session.user as typeof session.user & {
    role?: "user" | "seller" | "admin";
    sellerStatus?: string | null;
    isBanned?: boolean;
    profileImage?: string | null;
  };

  if (raw.isBanned) return <BannedNotice name={raw.name} />;

  const user: DashboardUser = {
    name: raw.name || "Bechedaw user",
    email: raw.email,
    role: raw.role || "user",
    sellerStatus: raw.sellerStatus ?? null,
    profileImage: raw.profileImage || raw.image || null,
  };

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
