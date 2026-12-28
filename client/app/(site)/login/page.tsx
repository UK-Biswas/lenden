import { Suspense } from "react";
import type { Metadata } from "next";
import LoginForm, { type TestAccount } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to your Bechedaw.com account.",
};

// Development-only seeded DEMO test accounts. Never sent to production clients.
const DEVELOPMENT_TEST_ACCOUNTS: TestAccount[] =
  process.env.NODE_ENV !== "production"
    ? [
        { role: "DEMO Buyer", email: "buyer@lenden.com", password: "Buyer@123" },
        { role: "DEMO Seller", email: "seller@lenden.com", password: "Seller@123" },
        { role: "DEMO Admin", email: "admin@lenden.com", password: "Admin@123" },
      ]
    : [];

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container-page py-20 text-center text-sm text-muted">Loading login...</div>}>
      <LoginForm testAccounts={DEVELOPMENT_TEST_ACCOUNTS} />
    </Suspense>
  );
}
