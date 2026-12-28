import { Suspense } from "react";
import type { Metadata } from "next";
import RegisterForm from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Register",
  description: "Create a buyer or seller account on Bechedaw.com.",
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="container-page py-20 text-center text-sm text-muted">Loading registration…</div>}>
      <RegisterForm />
    </Suspense>
  );
}
