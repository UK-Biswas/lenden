"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Lock,
  MapPin,
  PackageCheck,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONDITION_LABELS, formatBDT } from "@/lib/format";
import type { Category, Listing } from "@/lib/types";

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
  featuredListings = [],
}: {
  stats: HomeStats;
  categories: Category[];
  featuredListings?: Listing[];
}) {
  const [query, setQuery] = useState("");
  const spotlight = featuredListings[0];
  const secondary = featuredListings.slice(1, 3);
  const spotlightCategory =
    spotlight && typeof spotlight.categoryId === "object" && spotlight.categoryId
      ? spotlight.categoryId.name
      : spotlight?.category?.name;
  const sellerName = spotlight?.seller?.businessName || spotlight?.seller?.name || "Bechedaw verified seller";

  return (
    <section className="relative overflow-hidden bg-primary text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-32 size-[30rem] rounded-full bg-secondary/40 blur-3xl" />
        <div className="absolute -bottom-48 right-0 size-[34rem] rounded-full bg-accent/25 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(167,139,250,0.18),transparent_42%)]" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />
      </div>

      <div className="container-page relative grid items-center gap-12 py-14 sm:py-18 lg:grid-cols-[1.04fr_0.96fr] lg:gap-14 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-accent backdrop-blur">
            <Sparkles className="size-3.5" /> Bangladesh&apos;s community marketplace
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">
            Buy Smart.
            <br />
            <span className="bg-gradient-to-r from-accent via-white to-white bg-clip-text text-transparent">
              Sell Better.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
            Discover quality pre-owned goods from verified local sellers, pay securely with Stripe,
            and review every delivered purchase on Bechedaw.com.
          </p>

          <form
            action="/listings"
            className="mt-7 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/10 p-2 shadow-2xl shadow-primary/30 backdrop-blur sm:flex-row"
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

          {categories.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-white/55">
              <span className="font-medium">Popular:</span>
              {categories.slice(0, 5).map((category) => (
                <Link
                  key={category._id}
                  href={`/categories/${category._id}`}
                  className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-medium text-white/75 transition hover:border-accent/50 hover:bg-white/10 hover:text-white"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/become-seller">
              <Button variant="accent" size="lg">
                Start Selling
              </Button>
            </Link>
            <Link href="/listings">
              <Button
                variant="outline"
                size="lg"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              >
                Explore Listings
              </Button>
            </Link>
          </div>

          <div className="mt-9 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4">
            <div>
              <p className="text-2xl font-bold text-white">{stats.activeListings}</p>
              <p className="mt-0.5 text-xs text-white/55">Live listings</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.verifiedSellers}</p>
              <p className="mt-0.5 text-xs text-white/55">Verified sellers</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.completedOrders}</p>
              <p className="mt-0.5 text-xs text-white/55">Orders delivered</p>
            </div>
            <div>
              <p className="inline-flex items-center gap-1.5 text-2xl font-bold text-white">
                {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—"}
                <Star className="size-4 fill-amber-400 text-amber-400" />
              </p>
              <p className="mt-0.5 text-xs text-white/55">
                {stats.reviews > 0 ? `${stats.reviews} buyer reviews` : "Buyer rating"}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.12, ease: "easeOut" }}
          className="relative mx-auto w-full max-w-xl lg:max-w-none"
        >
          <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-accent/20 via-transparent to-secondary/30 blur-2xl" />

          {spotlight ? (
            <div className="relative">
              <Link
                href={`/listings/${spotlight._id}`}
                className="group block overflow-hidden rounded-[2rem] border border-white/15 bg-white/10 p-3 shadow-2xl shadow-primary/50 backdrop-blur-xl transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative aspect-[16/11] overflow-hidden rounded-[1.35rem] bg-surface-2">
                  {spotlight.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={spotlight.images[0]}
                      alt={spotlight.title}
                      className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid size-full place-items-center bg-gradient-to-br from-surface-2 to-accent/30 text-sm text-muted">
                      Bechedaw listing
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/55 via-transparent to-black/5" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                      <Sparkles className="size-3 text-accent" /> Featured
                    </span>
                    <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-primary">
                      {CONDITION_LABELS[spotlight.condition] || spotlight.condition}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-white backdrop-blur">
                    <MapPin className="size-3" /> {spotlight.location}
                  </div>
                </div>

                <div className="rounded-b-[1.35rem] bg-white px-4 pb-4 pt-4 text-primary sm:px-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-secondary">
                      {spotlightCategory || "Featured listing"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                      <BadgeCheck className="size-3.5" /> Verified seller
                    </span>
                  </div>
                  <h2 className="mt-1.5 line-clamp-1 text-lg font-bold tracking-tight sm:text-xl">
                    {spotlight.title}
                  </h2>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Price</p>
                      <p className="text-2xl font-bold tracking-tight text-primary">
                        {formatBDT(spotlight.price)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="max-w-[150px] truncate text-xs font-semibold text-primary">{sellerName}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                        View listing <ArrowUpRight className="size-3.5" />
                      </p>
                    </div>
                  </div>
                </div>
              </Link>

              {secondary.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {secondary.map((listing) => (
                    <Link
                      key={listing._id}
                      href={`/listings/${listing._id}`}
                      className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 p-2.5 backdrop-blur-xl transition hover:border-accent/40 hover:bg-white/15"
                    >
                      <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-white/10">
                        {listing.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={listing.images[0]}
                            alt={listing.title}
                            className="size-full object-cover transition-transform duration-500 group-hover:scale-110"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-xs font-semibold text-white">{listing.title}</p>
                        <p className="mt-1 text-xs font-bold text-accent">{formatBDT(listing.price)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/15 to-white/5 p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between rounded-2xl bg-primary/70 p-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-accent">Community marketplace</p>
                  <p className="mt-1 text-lg font-semibold">A safer way to buy and sell locally</p>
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
                  { icon: <Star className="size-4" />, label: "Real delivered-order reviews" },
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
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-xs text-white/70">
                <span>Categories ready to explore</span>
                <span className="font-bold text-white">{stats.categories}</span>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-primary/55 px-4 py-3 text-[11px] font-medium text-white/65 backdrop-blur">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-emerald-400" /> Every listing admin reviewed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-accent" /> Stripe verified payments
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PackageCheck className="size-3.5 text-amber-300" /> Delivered-order reviews only
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
