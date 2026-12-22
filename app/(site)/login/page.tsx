import { Suspense } from "react";
import type { Metadata } from "next";
import LoginForm from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to your Lenden.com account.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container-page py-20 text-center text-sm text-muted">Loading login…</div>}>
      <LoginForm />
    </Suspense>
  );
}
