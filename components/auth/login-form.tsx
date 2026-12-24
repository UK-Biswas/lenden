"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { clearAuthToken } from "@/lib/api";
import { safeRedirectPath } from "@/lib/roles";
import SocialButtons from "@/components/auth/social-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeRedirect = safeRedirectPath(searchParams.get("redirect"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    const code = searchParams.get("error");
    const description = searchParams.get("error_description");
    if (!code && !description) return "";
    if (description?.trim()) return description.trim().slice(0, 240);
    if (code === "access_denied") return "Social sign-in was cancelled.";
    if (code === "account_not_linked") {
      return "This email already has an account. Please sign in with your email and password instead.";
    }
    return "Sign-in could not be completed. Please try again.";
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Email address is required.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      const result = await authClient.signIn.email({
        email: trimmedEmail,
        password,
        rememberMe: true,
      });
      if (result?.error) {
        const message = result.error.message || "Invalid email or password.";
        setError(message);
        toast.error(message);
        return;
      }
      setPassword("");
      clearAuthToken();
      toast.success("Welcome back to Lenden!");
      router.push(safeRedirect || "/");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-border bg-white shadow-[0_20px_60px_rgba(23,21,47,0.08)] lg:grid-cols-[0.95fr_1.05fr]">
        <div className="relative hidden overflow-hidden bg-primary p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-secondary/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-accent/25 blur-3xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-accent">
              <ShieldCheck className="size-3.5" /> Secure account access
            </span>
            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight">
              Welcome back to <span className="text-accent">Lenden.com</span>
            </h1>
            <p className="mt-3 text-sm leading-6 text-white/65">
              Sign in to manage your purchase requests, track orders, save wishlist items and run
              your seller or admin workspace.
            </p>
          </div>
          <div className="relative space-y-4">
            {[
              { icon: <ShoppingBag className="size-4" />, title: "Buyer dashboard", text: "Track orders, wishlist and reviews in one place." },
              { icon: <Store className="size-4" />, title: "Seller workspace", text: "Publish listings and respond to buyer requests." },
              { icon: <Lock className="size-4" />, title: "Protected by JWT", text: "Every API request is verified server-side." },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent">
                  {item.icon}
                </span>
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-white/55">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Login</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary">Sign in to your account</h2>
          <p className="mt-2 text-sm text-muted">
            New to Lenden?{" "}
            <Link
              href={safeRedirect ? `/register?redirect=${encodeURIComponent(safeRedirect)}` : "/register"}
              className="font-semibold text-secondary hover:underline"
            >
              Create an account
            </Link>
          </p>

          <div className="mt-7">
            <SocialButtons callbackURL={safeRedirect || "/"} label="Sign in with" />
            <p className="mt-2.5 text-center text-[11px] leading-4 text-muted">
              Facebook sign-in is for buyer accounts only. Sellers and admins should sign in with
              email and password.
            </p>
            <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted">
              <span className="h-px flex-1 bg-border" /> or continue with email <span className="h-px flex-1 bg-border" />
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate aria-busy={loading}>
            <div>
              <Label htmlFor="login-email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="you@example.com"
                  className="pl-9"
                  disabled={loading}
                  aria-invalid={Boolean(error)}
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Enter your password"
                  className="px-9"
                  disabled={loading}
                  aria-invalid={Boolean(error)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition hover:text-primary cursor-pointer"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                role="alert"
                aria-live="polite"
              >
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="w-full"
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Signing in...
                </>
              ) : (
                <>
                  Sign In <ArrowRight />
                </>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
