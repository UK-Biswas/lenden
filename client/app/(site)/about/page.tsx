import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, HeartHandshake, PackageCheck, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { serverFetch } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "About Us",
  description: "Learn about Bechedaw.com, our mission and how we keep the community marketplace safe.",
};

export const dynamic = "force-dynamic";

interface PublicStats {
  activeListings: number;
  verifiedSellers: number;
  categories: number;
  reviews: number;
  avgRating: number;
  completedOrders: number;
}

export default async function AboutPage() {
  const stats = await serverFetch<PublicStats>("/api/stats/public", {
    activeListings: 0,
    verifiedSellers: 0,
    categories: 0,
    reviews: 0,
    avgRating: 0,
    completedOrders: 0,
  });

  const values = [
    {
      icon: <ShieldCheck className="size-5" />,
      title: "Trust through verification",
      text: "Seller applications and product listings are reviewed by real admins before they reach buyers. We enforce role permissions on the server, not just in the interface.",
    },
    {
      icon: <BadgeCheck className="size-5" />,
      title: "Honest reviews only",
      text: "Only buyers with a delivered order can post a review, and only once per order. This keeps seller ratings meaningful and transparent.",
    },
    {
      icon: <HeartHandshake className="size-5" />,
      title: "Community first",
      text: "Bechedaw is built for local buying and selling. We help people give quality pre-owned goods a second life while earning from items they no longer use.",
    },
    {
      icon: <Sparkles className="size-5" />,
      title: "Safe by design",
      text: "Payments are handled by Stripe with server-side amount calculation and webhook verification. No payment is confirmed from the browser alone.",
    },
  ];

  const steps = [
    {
      icon: <Users className="size-5" />,
      title: "Create your account",
      text: "Register as a buyer to start shopping, or as a seller to apply for approval. All accounts are protected with secure sessions and JWT-authenticated APIs.",
    },
    {
      icon: <PackageCheck className="size-5" />,
      title: "List or discover products",
      text: "Approved sellers submit products with images and details for moderation. Buyers search, filter and save favourites to their wishlist.",
    },
    {
      icon: <ShieldCheck className="size-5" />,
      title: "Order and pay securely",
      text: "Place a purchase request, complete Stripe checkout, then track your order as the seller ships it and you confirm delivery.",
    },
  ];

  return (
    <>
      <section className="relative overflow-hidden bg-primary py-16 text-white sm:py-20">
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-secondary/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 size-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="container-page relative max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">About Bechedaw.com</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            A trusted community marketplace to buy smart and sell better
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/65 sm:text-base">
            Bechedaw.com connects local buyers with verified sellers in a moderated environment where
            every listing is reviewed, every payment is protected and every review comes from a real
            delivered purchase.
          </p>
        </div>
      </section>

      <section className="container-page -mt-8 relative z-10">
        <div className="grid gap-4 rounded-3xl border border-border bg-white p-5 shadow-xl sm:grid-cols-2 lg:grid-cols-4 sm:p-6">
          {[
            { label: "Active listings", value: stats.activeListings },
            { label: "Approved sellers", value: stats.verifiedSellers },
            { label: "Completed orders", value: stats.completedOrders },
            {
              label: "Average review",
              value: stats.reviews > 0 ? `${stats.avgRating.toFixed(1)} / 5` : "New",
            },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-surface p-4 text-center">
              <p className="text-2xl font-bold tracking-tight text-primary">{item.value}</p>
              <p className="mt-1 text-xs font-medium text-muted">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Our mission</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Making second-hand trading feel safe again
            </h2>
            <p className="mt-4 text-sm leading-7 text-muted">
              Traditional classifieds are full of uncertainty: unverified sellers, misleading listings
              and payments with no recourse. Bechedaw.com was created to fix that experience for local
              communities.
            </p>
            <p className="mt-3 text-sm leading-7 text-muted">
              We combine human moderation from our admin team with strong technical safeguards. Roles
              are enforced by the backend, payments are verified with Stripe webhooks, uploaded images
              are validated, and reviews are locked to delivered orders.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/listings">
                <Button variant="secondary">
                  Browse Listings <ArrowRight />
                </Button>
              </Link>
              <Link href="/become-seller">
                <Button variant="outline">Become a Seller</Button>
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {values.map((value) => (
              <Card key={value.title} className="p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-secondary">
                  {value.icon}
                </span>
                <h3 className="mt-3.5 text-sm font-semibold text-primary">{value.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-muted">{value.text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface/70 py-16 sm:py-20">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">How Bechedaw works</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Simple for buyers. Powerful for sellers.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <Card key={step.title} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-secondary/10 text-secondary">
                    {step.icon}
                  </span>
                  <span className="text-3xl font-bold text-surface-2">0{index + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-primary">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-secondary to-primary p-8 text-white sm:p-12">
          <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-accent/25 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Questions or feedback?</h2>
              <p className="mt-2 text-sm leading-6 text-white/70">
                Our support team is here to help buyers, sellers and partners. Reach out and we will
                get back to you.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/contact">
                <Button variant="accent" size="lg">
                  Contact Support
                </Button>
              </Link>
              <Link href="/register">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  Join Bechedaw
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
