import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardIndexPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login?redirect=/dashboard");
  const role = (session.user as { role?: string }).role;
  if (role === "admin") redirect("/dashboard/admin");
  if (role === "seller") redirect("/dashboard/seller");
  redirect("/dashboard/user");
}
