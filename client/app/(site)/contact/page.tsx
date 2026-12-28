import type { Metadata } from "next";
import ContactForm from "@/components/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with Bechedaw.com support for help with buying, selling or payments.",
};

export default function ContactPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Contact</p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          We are here to help
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Have a question about an order, a listing or your seller account? Reach out to the Bechedaw
          support team.
        </p>
      </div>
      <div className="mt-8">
        <ContactForm />
      </div>
    </div>
  );
}
