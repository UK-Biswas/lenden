"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error:", error.message);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-20">
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-red-50 text-red-500">
          <AlertTriangle className="size-9" />
        </div>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-primary">Something went wrong</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          An unexpected error occurred while loading this page. Please try again or return to the home
          page.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Button variant="secondary" onClick={() => reset()}>
            <RefreshCw /> Try Again
          </Button>
          <Link href="/">
            <Button variant="outline">Back to Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
