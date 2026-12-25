import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms and conditions for using Lenden.com.",
};

const SECTIONS = [
  {
    title: "1. Acceptance of terms",
    body: "By creating an account or using Lenden.com, you agree to these Terms & Conditions. You must provide accurate information and keep your login credentials secure.",
  },
  {
    title: "2. Accounts and roles",
    body: "Lenden.com offers buyer, seller and administrator roles. Seller accounts and seller applications require approval by an administrator before products can be listed. Administrator accounts are created internally and cannot be registered publicly. Attempting to register as an admin will not grant admin access.",
  },
  {
    title: "3. Listings and moderation",
    body: "Approved sellers may submit listings with accurate titles, descriptions, prices, conditions, locations and images. Every new or edited listing is reviewed by an administrator before appearing publicly. Lenden may reject or remove listings that are misleading, prohibited or otherwise unsuitable.",
  },
  {
    title: "4. Orders and payments",
    body: "Placing a purchase request creates an order that remains pending until payment is completed through Stripe. Payment amounts are calculated by the server from the order record. An order is only confirmed after the backend verifies payment with Stripe. Pending unpaid orders can be cancelled by the buyer. Paid orders can only be cancelled or refunded with administrator assistance.",
  },
  {
    title: "5. Shipping and delivery",
    body: "Sellers are responsible for packing and shipping paid orders. Buyers provide a complete shipping address. The buyer or seller may mark a shipped order as delivered when it has been received. Orders with paid status cannot be shipped until payment is confirmed.",
  },
  {
    title: "6. Reviews",
    body: "Buyers may submit one review per delivered order. Reviews should reflect the actual transaction. Administrators may remove reviews that violate these terms or are abusive or misleading.",
  },
  {
    title: "7. Prohibited activity",
    body: "You may not use Lenden.com to sell illegal or stolen items, abuse the platform, attempt to bypass listing moderation, manipulate payments or interfere with the security of the service. Accounts that violate these terms may be banned.",
  },
  {
    title: "8. Image uploads and content",
    body: "Images uploaded to Lenden.com are validated for type and size and hosted using ImgBB. By uploading content, you confirm you have the right to use it and grant Lenden permission to display it on the marketplace.",
  },
  {
    title: "9. Contact",
    body: "Questions about these terms can be sent to support@lenden.com.",
  },
];

export default function TermsPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-3xl">
        <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-secondary">
          <FileText className="size-6" />
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-secondary">Legal</p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          Terms &amp; Conditions
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Last updated: December 2026. These terms describe how Lenden.com works and what you can
          expect from our community marketplace.
        </p>

        <div className="mt-8 space-y-5">
          {SECTIONS.map((section) => (
            <Card key={section.title} className="p-5 sm:p-6">
              <h2 className="text-base font-semibold text-primary">{section.title}</h2>
              <p className="mt-2 text-sm leading-7 text-muted">{section.body}</p>
            </Card>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/contact">
            <Button variant="secondary">Contact Support</Button>
          </Link>
          <Link href="/about">
            <Button variant="outline">About Lenden</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
