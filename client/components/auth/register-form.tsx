"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Image as ImageIcon, Lock, Mail, ShoppingBag, Store, User } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { clearAuthToken } from "@/lib/api";
import { dashboardForRole, safeRedirectPath } from "@/lib/roles";
import SocialButtons from "@/components/auth/social-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Mode = "buy" | "sell";

export default function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeRedirect = safeRedirectPath(searchParams.get("redirect"));

  const [mode, setMode] = useState<Mode>("buy");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const role = mode === "sell" ? "seller" : "user";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (profileImage.trim() && !/^https?:\/\/\S+$/i.test(profileImage.trim())) {
      setError("Profile image must be a valid URL starting with http:// or https://.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
      setError("Password must include at least one uppercase and one lowercase letter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        password,
        signupRole: role,
      };
      if (mode === "sell" && businessName.trim()) payload.businessName = businessName.trim();
      if (profileImage.trim()) payload.profileImage = profileImage.trim();

      const result = await authClient.signUp.email(
        payload as Parameters<typeof authClient.signUp.email>[0]
      );
      if (result?.error) {
        setError(result.error.message || "Could not create your account");
        return;
      }
      clearAuthToken();
      toast.success(
        mode === "sell"
          ? "Seller account created! Complete verification from your dashboard."
          : "Account created. Welcome to Bechedaw!"
      );
      router.push(safeRedirect || dashboardForRole(role));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-border bg-white shadow-[0_20px_60px_rgba(23,21,47,0.08)]">
        <div className="relative overflow-hidden bg-primary px-6 py-8 text-white sm:px-10">
          <div className="pointer-events-none absolute -right-14 -top-16 size-56 rounded-full bg-secondary/40 blur-3xl" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Create account</p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Join the Bechedaw community
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-6 text-white/65">
              Choose how you want to start. You can always apply to become a seller later from the
              buyer dashboard.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("buy")}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer",
                mode === "buy"
                  ? "border-secondary bg-surface-2 ring-2 ring-accent/30"
                  : "border-border bg-white hover:bg-surface"
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  mode === "buy" ? "bg-secondary text-white" : "bg-surface-2 text-secondary"
                )}
              >
                <ShoppingBag className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-primary">Register as Buyer</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">
                  Browse, order and review items.
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode("sell")}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer",
                mode === "sell"
                  ? "border-secondary bg-surface-2 ring-2 ring-accent/30"
                  : "border-border bg-white hover:bg-surface"
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  mode === "sell" ? "bg-secondary text-white" : "bg-surface-2 text-secondary"
                )}
              >
                <Store className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-primary">Register as Seller</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">
                  Apply for approval to list products.
                </span>
              </span>
            </button>
          </div>

          {mode === "sell" && (
            <div className="mt-4 rounded-xl border border-secondary/20 bg-surface-2 px-4 py-3 text-xs leading-5 text-secondary">
              Seller accounts start with a <strong>pending</strong> status. Submit your verification
              details from the dashboard; an admin must approve your account before listings go live.
            </div>
          )}

          <div className="mt-7">
            {mode === "buy" ? (
              <>
                <SocialButtons callbackURL={safeRedirect || "/"} label="Sign up with" />
                <p className="mt-2.5 text-center text-[11px] leading-4 text-muted">
                  Google sign-up is for buyer accounts only. Sellers and admins should sign up with
                  email.
                </p>
                <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted">
                  <span className="h-px flex-1 bg-border" /> or sign up with email <span className="h-px flex-1 bg-border" />
                </div>
              </>
            ) : (
              <div className="mb-6 rounded-xl border border-secondary/20 bg-surface-2 px-4 py-3 text-xs leading-5 text-secondary">
                Seller accounts are created with the email form below so we can verify your
                business details. Google sign-up is available for buyers only.
              </div>
            )}
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="register-name">Full name</Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="register-name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your full name"
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="register-email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="register-email"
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

            {mode === "sell" && (
              <div>
                <Label htmlFor="register-business">Business or shop name (optional)</Label>
                <div className="relative">
                  <Store className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input
                    id="register-business"
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    placeholder="e.g. Dhaka Bookhouse"
                    className="pl-9"
                  />
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="register-image">Profile image URL (optional)</Label>
              <div className="relative">
                <ImageIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="register-image"
                  type="url"
                  value={profileImage}
                  onChange={(event) => setProfileImage(event.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="pl-9"
                />
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Add a profile photo URL now, or upload one later from Profile Settings.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="register-password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="6+ chars, upper & lowercase"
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
              <div>
                <Label htmlFor="register-confirm">Confirm password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input
                    id="register-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repeat your password"
                    className="pl-9"
                    required
                  />
                </div>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={loading}>
              {loading
                ? "Creating account..."
                : mode === "sell"
                  ? "Create Seller Account"
                  : "Create Buyer Account"}{" "}
              <ArrowRight />
            </Button>
            <p className="text-center text-xs leading-5 text-muted">
              By creating an account you agree to use Bechedaw.com responsibly and provide accurate
              information.
            </p>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Already have an account?{" "}
            <Link
              href={safeRedirect ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : "/login"}
              className="font-semibold text-secondary hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
