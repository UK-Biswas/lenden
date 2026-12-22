"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { clearAuthToken } from "@/lib/api";
import { dashboardForRole, safeRedirectPath } from "@/lib/roles";
import SocialButtons from "@/components/auth/social-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export const DEMO_ACCOUNTS = [
  { label: "Buyer", email: "buyer@lenden.com", password: "Buyer@123" },
  { label: "Seller", email: "seller@lenden.com", password: "Seller@123" },
  { label: "Admin", email: "admin@lenden.com", password: "Admin@123" },
];

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeRedirect = safeRedirectPath(searchParams.get("redirect"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
        rememberMe: true,
      });
      if (result?.error) {
        setError(result.error.message || "Invalid email or password");
        return;
      }
      clearAuthToken();
      const role = (result?.data?.user as { role?: string } | undefined)?.role;
      toast.success("Welcome back to Lenden!");
      router.push(safeRedirect || dashboardForRole(role));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError("");
    toast.info(`${account.label} demo credentials filled`);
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
            <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted">
              <span className="h-px flex-1 bg-border" /> or continue with email <span className="h-px flex-1 bg-border" />
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="login-email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="pl-9"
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
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="px-9"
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
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"} <ArrowRight />
            </Button>
          </form>

          <Card className="mt-6 border-dashed bg-surface/60 p-4 shadow-none">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <CheckCircle2 className="size-3.5 text-secondary" /> Seeded test accounts
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="rounded-xl border border-border bg-white px-3 py-2 text-left text-xs transition hover:border-accent hover:bg-surface-2 cursor-pointer"
                >
                  <span className="block font-semibold text-primary">{account.label}</span>
                  <span className="block truncate text-[10px] text-muted">{account.email}</span>
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] leading-4 text-muted">
              Click a role to fill the default credentials, then press Sign In. Change default
              passwords before production use.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
