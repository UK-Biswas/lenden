"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Provider = "google";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84c.87-2.6 3.3-4.51 6.16-4.51Z"
    />
  </svg>
);

export default function SocialButtons({
  callbackURL = "/",
  label = "Continue",
  onUnavailable,
}: {
  callbackURL?: string;
  label?: string;
  onUnavailable?: (provider: Provider) => void;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/providers")
      .then((res) => res.json())
      .then((data) => {
        if (active) setAvailable(Boolean(data.google));
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSocial(provider: Provider) {
    if (loading) return;
    if (!available) {
      toast.error("Google sign-in is not configured yet. Contact the site administrator.");
      onUnavailable?.(provider);
      return;
    }
    setLoading(true);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL,
      });
      if (result?.error) {
        toast.error(result.error.message || "Could not start Google sign-in");
        setLoading(false);
        return;
      }
      const url = result?.data?.url;
      if (url) window.location.href = url;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start Google sign-in");
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => handleSocial("google")}
      disabled={loading || available === null}
      aria-busy={loading}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-semibold text-foreground transition hover:bg-surface disabled:opacity-60 cursor-pointer"
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon />}
      {label} Google
    </button>
  );
}
