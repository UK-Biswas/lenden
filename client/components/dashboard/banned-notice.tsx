"use client";

import { useRouter } from "next/navigation";
import { Ban, LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { clearAuthToken } from "@/lib/api";
import { Button } from "@/components/ui/button";

export default function BannedNotice({ name }: { name?: string }) {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    clearAuthToken();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="grid min-h-screen place-items-center bg-surface px-4">
      <div className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-red-100 text-red-600">
          <Ban className="size-8" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-primary">Account suspended</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          {name ? `${name}, your` : "Your"} Bechedaw account has been banned by an administrator.
          Dashboard access and marketplace actions are disabled. Contact support@lenden.com if you
          believe this was a mistake.
        </p>
        <Button variant="outline" className="mt-6" onClick={signOut}>
          <LogOut /> Sign Out
        </Button>
      </div>
    </div>
  );
}
