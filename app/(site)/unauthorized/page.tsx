import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, LayoutDashboard, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Unauthorized",
};

export default function UnauthorizedPage() {
  return (
    <div className="container-page py-20 sm:py-28">
      <div className="mx-auto max-w-lg text-center">
        <div className="relative mx-auto grid size-24 place-items-center rounded-[2rem] bg-red-50 text-red-500">
          <span className="absolute -right-1 -top-1 grid size-8 place-items-center rounded-full bg-red-500 text-xs font-bold text-white">
            403
          </span>
          <ShieldAlert className="size-11" />
        </div>
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.16em] text-secondary">Access denied</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-primary">Unauthorized</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          You do not have permission to view this page. Your account does not have the required role,
          or the page belongs to a different dashboard.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/dashboard">
            <Button variant="secondary">
              <LayoutDashboard /> Go to My Dashboard
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline">
              <ArrowLeft /> Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
