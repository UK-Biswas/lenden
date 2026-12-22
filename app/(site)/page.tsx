import Link from "next/link";
import { ArrowRight, BadgeCheck, Handshake, MessageSquareText, PackageCheck, Search, ShieldCheck, Star, Store } from "lucide-react";
import HeroBanner, { type HomeStats } from "@/components/home/hero-banner";
import { ListingCard } from "@/components/listing-card";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { serverFetch } from "@/lib/server-api";
import type { Category, Listing, Review } from "@/lib/types";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

interface PaginatedListings {
  items: Listing[];
  total: number;
}

export default async function HomePage() {
  const [featured, categoriesRes, newest, reviewsRes, stats] = await Promise.all([
    serverFetch<{ items: Listing[] }>("/api/listings/featured", { items: [] }),
    serverFetch<{ categories: Category[] }>("/api/categories", { categories: [] }),
    serverFetch<PaginatedListings>("/api/listings?limit=6&sort=newest", { items: [], total: 0 }),
    serverFetch<{ items: Review[] }>("/api/reviews?limit=3", { items: [] }),
    serverFetch<HomeStats>("/api/stats/public", {
      activeListings: 0,
      verifiedSellers: 0,
      categories: 0,
      reviews: 0,
      avgRating: 0,
      completedOrders: 0,
    }),
  ]);

  const featuredItems = featured.items.length ? featured.items : newest.items;
  const categories = categoriesRes.categories;
  const reviews = reviewsRes.items;

  return (
    <>
      <HeroBanner stats={stats} categories={categories} />

      <section className="container-page py-16 sm:py-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Browse by category</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Find what you need
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
              Explore curated categories filled with moderated listings from approved sellers across Bangladesh.
            </p>
          </div>
          <Link
            href="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
          >
            All categories <ArrowRight className="size-4" />
          </Link>
        </div>

        {categories.length ? (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categories.slice(0, 6).map((category) => (
              <Link
                key={category._id}
                href={`/categories/${category._id}`}
                className="group overflow-hidden rounded-2xl border border-border bg-white transition-all hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-lg"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                  {category.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={category.image}
                      alt={category.name}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid size-full place-items-center bg-gradient-to-br from-surface-2 to-accent/30 font-semibold text-secondary">
                      {category.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/70 via-primary/5 to-transparent" />
                  <p className="absolute bottom-2.5 left-3 right-3 text-sm font-semibold text-white">
                    {category.name}
                  </p>
                </div>
                <p className="px-3 py-2.5 text-[11px] font-medium text-muted">
                  {category.listingCount || 0} listing{category.listingCount === 1 ? "" : "s"}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            className="mt-8"
            title="Categories coming soon"
            description="Our team is preparing the marketplace categories. Please check back shortly."
          />
        )}
      </section>

      <section className="bg-surface/70 py-16 sm:py-20">
        <div className="container-page">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">
                {featured.items.length ? "Featured picks" : "Fresh arrivals"}
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                {featured.items.length ? "Handpicked listings" : "Newest on Lenden"}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                Every listing is reviewed by our admin team before it goes live in the marketplace.
              </p>
            </div>
            <Link
              href="/listings"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
            >
              Browse all listings <ArrowRight className="size-4" />
            </Link>
          </div>

          {featuredItems.length ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredItems.slice(0, 6).map((listing) => (
                <ListingCard key={listing._id} listing={listing} />
              ))}
            </div>
          ) : (
            <EmptyState
              className="mt-8"
              icon={<PackageCheck className="size-6" />}
              title="No listings are live yet"
              description="Be the first seller on Lenden.com. Submit your product for admin review and start reaching local buyers."
              action={
                <Link href="/become-seller">
                  <Button variant="secondary">Become a Seller</Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">How it works</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            A safer way to buy and sell locally
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            From discovery to delivery, Lenden keeps every step transparent for buyers, sellers and admins.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: <Search className="size-5" />,
              step: "01",
              title: "Discover verified listings",
              text: "Search, filter and sort moderated products by category, price, condition and location.",
            },
            {
              icon: <ShieldCheck className="size-5" />,
              step: "02",
              title: "Order and pay securely",
              text: "Place a purchase request and complete payment through a backend-verified Stripe checkout session.",
            },
            {
              icon: <Star className="size-5" />,
              step: "03",
              title: "Receive and review",
              text: "Track your order from confirmed to shipped and delivered, then leave one honest review.",
            },
          ].map((item) => (
            <Card key={item.step} className="relative overflow-hidden p-6">
              <span className="absolute right-5 top-4 text-4xl font-bold text-surface-2">{item.step}</span>
              <div className="grid size-11 place-items-center rounded-2xl bg-secondary/10 text-secondary">
                {item.icon}
              </div>
              <h3 className="mt-4 text-base font-semibold text-primary">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{item.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-primary py-16 text-white sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Why Lenden</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Built for trust, not risky classifieds
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/65">
              No fake products, no untraceable payments and no unverified reviews. Every part of the
              marketplace is protected by server-side validation.
            </p>
            <Link href="/about" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
              Learn about our mission <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: <BadgeCheck className="size-5" />,
                title: "Moderated products",
                text: "Listings stay pending until an admin approves them, keeping low-quality items out.",
              },
              {
                icon: <ShieldCheck className="size-5" />,
                title: "Secure Stripe payments",
                text: "The server derives every payment amount and verifies Stripe webhooks before confirming orders.",
              },
              {
                icon: <Store className="size-5" />,
                title: "Verified sellers",
                text: "Seller applications are reviewed by admins before selling access is unlocked.",
              },
              {
                icon: <MessageSquareText className="size-5" />,
                title: "Honest reviews",
                text: "Only buyers with delivered orders can submit a single review per purchase.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/20 text-accent">
                  {item.icon}
                </span>
                <h3 className="mt-3.5 text-sm font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-white/60">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Community voices</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Recent buyer reviews
            </h2>
          </div>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {reviews.map((review) => (
              <Card key={review._id} className="p-6">
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`size-4 ${i < review.rating ? "fill-amber-400 text-amber-400" : "text-border"}`}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-6 text-foreground/85">“{review.comment}”</p>
                <div className="mt-4 border-t border-border pt-3 text-xs text-muted">
                  <p className="font-semibold text-primary">{review.reviewer?.name || "Lenden buyer"}</p>
                  <p className="mt-0.5">
                    {review.listingTitle ? `${review.listingTitle} · ` : ""}
                    {formatDate(review.createdAt)}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="container-page pb-16 sm:pb-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-secondary via-secondary to-primary p-8 text-white sm:p-12">
          <div className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-accent/30 blur-3xl" />
          <div className="relative max-w-2xl">
            <Badge className="bg-white/15 text-white">For sellers</Badge>
            <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              Turn your unused items into sales
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">
              Apply for a seller account, get approved by our admin team, publish listings and manage
              every customer request from one dashboard.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/become-seller">
                <Button variant="accent" size="lg">
                  Become a Seller
                </Button>
              </Link>
              <Link href="/register">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  Create Free Account
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
