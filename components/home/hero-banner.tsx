"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Lock, Search, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBDT } from "@/lib/format";
import type { Category } from "@/lib/types";

export interface HomeStats {
  activeListings: number;
  verifiedSellers: number;
  categories: number;
  reviews: number;
  avgRating: number;
  completedOrders: number;
}

export default function HeroBanner({
  stats,
  categories,
}: {
  stats: HomeStats;
  categories: Category[];
}) {
  const [query, setQuery] = useState("");

  return (
    <section className="relative overflow-hidden bg-primary text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 size-96 rounded-full bg-secondary/35 blur-3xl" />
        <div className="absolute -bottom-40 right-0 size-[28rem] rounded-full bg-accent/25 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(167,139,250,0.16),transparent_45%)]" />
      </div>

      <div className="container-page relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-accent backdrop-blur">
            <Sparkles className="size-3.5" /> Bangladesh&apos;s community marketplace
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            Buy Smart.
            <br />
            <span className="bg-gradient-to-r from-accent to-white bg-clip-text text-transparent">
              Sell Better.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
            Discover quality pre-owned goods from verified local sellers, pay securely with Stripe,
            and review every delivered purchase on Lenden.com.
          </p>

          <form
            action="/listings"
            className="mt-8 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/10 p-2 backdrop-blur sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/50" />
              <input
                name="q"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search books, electronics, furniture..."
                aria-label="Search listings"
                className="h-11 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-white outline-none placeholder:text-white/45"
              />
            </div>
            <Button type="submit" variant="secondary" size="lg" className="sm:w-auto">
              Search Marketplace <ArrowRight />
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/listings">
              <Button variant="accent" size="lg">
                Browse Listings
              </Button>
            </Link>
            <Link href="/become-seller">
              <Button
                variant="outline"
                size="lg"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              >
                Start Selling
              </Button>
            </Link>
          </div>

          <div className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
            <div>
              <p className="text-2xl font-bold text-white">{stats.activeListings}</p>
              <p className="mt-0.5 text-xs text-white/55">Active listings</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.verifiedSellers}</p>
              <p className="mt-0.5 text-xs text-white/55">Approved sellers</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.categories}</p>
              <p className="mt-0.5 text-xs text-white/55">Categories</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.12, ease: "easeOut" }}
          className="relative mx-auto w-full max-w-md lg:max-w-none"
        >
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/15 to-white/5 p-5 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between rounded-2xl bg-primary/70 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-accent">
                  Community marketplace
                </p>
                <p className="mt-1 text-lg font-semibold">Trusted by local buyers &amp; sellers</p>
              </div>
              <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-white">
                <BadgeCheck className="size-5" />
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { icon: <ShieldCheck className="size-4" />, label: "Admin moderated listings" },
                { icon: <Lock className="size-4" />, label: "Stripe secured payments" },
                { icon: <BadgeCheck className="size-4" />, label: "Verified seller approval" },
                { icon: <Sparkles className="size-4" />, label: "Real delivered-order reviews" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs font-medium leading-5 text-white/80"
                >
                  <span className="mb-2 grid size-8 place-items-center rounded-xl bg-accent/20 text-accent">
                    {item.icon}
                  </span>
                  {item.label}
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl bg-white p-4 text-primary shadow-lg">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
                <span>Explore categories</span>
                <Link href="/categories" className="inline-flex items-center gap-1 text-secondary">
                  View all <ArrowRight className="size-3.5" />
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {categories.slice(0, 5).map((category) => (
                  <Link
                    key={category._id}
                    href={`/categories/${category._id}`}
                    className="rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent hover:bg-surface-2 hover:text-secondary"
                  >
                    {category.name}
                  </Link>
                ))}
                {!categories.length && (
                  <p className="text-xs text-muted">Categories are being set up.</p>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
                <span>
                  {stats.completedOrders} completed order{stats.completedOrders === 1 ? "" : "s"}
                </span>
                <span className="font-semibold text-primary">
                  {stats.reviews > 0
                    ? `${stats.avgRating.toFixed(1)} ★ from ${stats.reviews} reviews`
                    : "Reviews from real buyers"}
                </span>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-5 -left-4 hidden rounded-2xl border border-white/10 bg-primary/90 px-4 py-3 shadow-xl backdrop-blur sm:block">
            <p className="text-[10px] uppercase tracking-wider text-white/50">Average review</p>
            <p className="text-lg font-bold">
              {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—"}{" "}
              <span className="text-sm font-medium text-accent">out of 5</span>
            </p>
          </div>
          <div className="absolute -right-3 -top-4 hidden rounded-2xl bg-white px-4 py-2.5 text-primary shadow-xl sm:block">
            <p className="text-[10px] uppercase tracking-wider text-muted">Starting price</p>
            <p className="text-sm font-bold">{formatBDT(0)} platform fee</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
