"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Provider = "google" | "facebook";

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

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" fill="#1877F2" aria-hidden="true">
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.45-4.92 8.45-9.94z" />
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
  const [available, setAvailable] = useState<Record<Provider, boolean> | null>(null);
  const [loading, setLoading] = useState<Provider | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/providers")
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setAvailable({ google: Boolean(data.google), facebook: Boolean(data.facebook) });
        }
      })
      .catch(() => {
        if (active) setAvailable({ google: false, facebook: false });
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSocial(provider: Provider) {
    if (loading !== null) return;
    if (!available?.[provider]) {
      const message = `${provider === "google" ? "Google" : "Facebook"} sign-in is not configured yet. Contact the site administrator.`;
      toast.error(message);
      onUnavailable?.(provider);
      return;
    }
    setLoading(provider);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL,
      });
      if (result?.error) {
        toast.error(result.error.message || `Could not start ${provider} sign-in`);
        setLoading(null);
        return;
      }
      const url = result?.data?.url;
      if (url) window.location.href = url;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not start ${provider} sign-in`);
      setLoading(null);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleSocial("google")}
          disabled={loading !== null || available === null}
          aria-busy={loading === "google"}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-semibold text-foreground transition hover:bg-surface disabled:opacity-60 cursor-pointer"
        >
          {loading === "google" ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon />}
          {label} Google
        </button>
        <button
          type="button"
          onClick={() => handleSocial("facebook")}
          disabled={loading !== null || available === null}
          aria-busy={loading === "facebook"}
          title="Facebook login is available for buyer accounts only"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-semibold text-foreground transition hover:bg-surface disabled:opacity-60 cursor-pointer"
        >
          {loading === "facebook" ? <Loader2 className="size-4 animate-spin" /> : <FacebookIcon />}
          {label} Facebook
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] leading-4 text-muted">
        Facebook login is available for buyer accounts only. Sellers and admins should sign in with
        email.
      </p>
    </div>
  );
}
