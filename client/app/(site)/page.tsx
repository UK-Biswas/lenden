import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  ChevronRight,
  ClipboardList,
  CreditCard,
  HelpCircle,
  MessageSquareText,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Truck,
  UserPlus,
} from "lucide-react";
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

const EMPTY_STATS: HomeStats = {
  activeListings: 0,
  verifiedSellers: 0,
  categories: 0,
  reviews: 0,
  avgRating: 0,
  completedOrders: 0,
};

const FAQS = [
  {
    question: "How does Bechedaw keep listings trustworthy?",
    answer:
      "Every new or edited listing is reviewed by an administrator before it appears publicly. Sellers also need an approved seller account before they can publish products.",
  },
  {
    question: "How do payments work?",
    answer:
      "Place a purchase request for an available listing, then complete payment on Stripe checkout. The amount is calculated on the server and confirmed through a verified webhook before the order is marked paid.",
  },
  {
    question: "When can I leave a review?",
    answer:
      "Reviews open only after your order is marked delivered. Each buyer can submit one review per delivered order with a 1–5 star rating and a written comment.",
  },
  {
    question: "How do I become a seller?",
    answer:
      "Sign in and submit your business details from the Become a Seller page. An admin reviews the application; once approved, your seller dashboard unlocks listing management and buyer requests.",
  },
  {
    question: "Can I cancel or refund an order?",
    answer:
      "Unpaid orders can be cancelled by the buyer from the dashboard. Paid orders are handled by an administrator through the refund flow, and refunded orders update both payment and order status.",
  },
];

function reviewerInitials(name?: string) {
  return (name || "Bechedaw Buyer")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default async function HomePage() {
  const [featured, categoriesRes, newest, reviewsRes, stats] = await Promise.all([
    serverFetch<{ items: Listing[] }>("/api/listings/featured", { items: [] }),
    serverFetch<{ categories: Category[] }>("/api/categories", { categories: [] }),
    serverFetch<PaginatedListings>("/api/listings?limit=10&sort=newest", { items: [], total: 0 }),
    serverFetch<{ items: Review[] }>("/api/reviews?limit=4", { items: [] }),
    serverFetch<HomeStats>("/api/stats/public", EMPTY_STATS),
  ]);

  const categories = categoriesRes.categories;
  const reviews = reviewsRes.items;
  const featuredItems = featured.items.slice(0, 4);
  const displayFeatured = featuredItems;
  const featuredIds = new Set(displayFeatured.map((listing) => listing._id));
  const freshItems = newest.items.filter((listing) => !featuredIds.has(listing._id)).slice(0, 4);
  const heroListings = featured.items.length ? featured.items : newest.items.slice(0, 4);
  const averageRating = stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—";

  return (
    <>
      <HeroBanner stats={stats} categories={categories} featuredListings={heroListings} />

      <section className="border-b border-border bg-white">
        <div className="container-page grid gap-3 py-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <ShieldCheck className="size-5" />,
              title: "Admin-reviewed listings",
              text: "Every product is checked before it goes live.",
            },
            {
              icon: <Store className="size-5" />,
              title: "Verified local sellers",
              text: `${stats.verifiedSellers} approved storefront${stats.verifiedSellers === 1 ? "" : "s"} ready to help.`,
            },
            {
              icon: <CreditCard className="size-5" />,
              title: "Stripe-secured checkout",
              text: "Server-verified payments with webhook confirmation.",
            },
            {
              icon: <Truck className="size-5" />,
              title: "Tracked order journey",
              text: `${stats.completedOrders} completed order${stats.completedOrders === 1 ? "" : "s"} and ${stats.reviews} verified review${stats.reviews === 1 ? "" : "s"}.`,
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-2xl border border-border bg-surface/60 p-4 transition hover:border-accent/50 hover:bg-white"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary/10 text-secondary">
                {item.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-primary">{item.title}</p>
                <p className="mt-0.5 text-xs leading-5 text-muted">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Browse by category</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Popular Categories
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
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {categories.slice(0, 6).map((category) => (
              <Link
                key={category._id}
                href={`/categories/${category._id}`}
                className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-border bg-surface-2 shadow-[0_8px_30px_rgba(23,21,47,0.05)] transition-all hover:-translate-y-1 hover:border-accent/60 hover:shadow-xl"
              >
                {category.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={category.image}
                    alt={category.name}
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-110"
                    loading="lazy"
                  />
                ) : (
                  <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-surface-2 to-accent/30 text-3xl font-bold text-secondary">
                    {category.name.slice(0, 1)}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/35 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-primary shadow-sm backdrop-blur">
                  {category.listingCount || 0} listing{category.listingCount === 1 ? "" : "s"}
                </span>
                <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/15 text-white opacity-0 backdrop-blur transition-all group-hover:opacity-100">
                  <ArrowRight className="size-4 -rotate-45" />
                </span>
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="text-base font-bold leading-snug text-white">{category.name}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-white/70">
                    Explore category <ChevronRight className="size-3" />
                  </p>
                </div>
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
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-secondary">
                <Sparkles className="size-3.5" />
                Featured picks
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                Handpicked listings
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                Standout products from approved sellers, each reviewed by our admin team before appearing here.
              </p>
            </div>
            <Link
              href="/listings"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
            >
              Browse all listings <ArrowRight className="size-4" />
            </Link>
          </div>

          {displayFeatured.length ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {displayFeatured.map((listing) => (
                <ListingCard key={listing._id} listing={listing} />
              ))}
            </div>
          ) : (
            <EmptyState
              className="mt-8"
              icon={<PackageCheck className="size-6" />}
              title="No featured listings yet"
              description="Be the first seller on Bechedaw.com. Submit your product for admin review and start reaching local buyers."
              action={
                <Link href="/become-seller">
                  <Button variant="secondary">Become a Seller</Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      {freshItems.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Just landed</p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                Fresh on Bechedaw
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                The latest approved products from our seller community, updated as new items go live.
              </p>
            </div>
            <Link
              href="/listings?sort=newest"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
            >
              View new arrivals <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {freshItems.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        </section>
      )}

      <section className="bg-white py-16 sm:py-20">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">
              4 simple steps
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              How Bechedaw.com Works
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              From discovery to delivery, Bechedaw keeps every step transparent for buyers, sellers and admins.
            </p>
          </div>

          <div className="relative mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <div className="pointer-events-none absolute left-[12%] right-[12%] top-11 hidden border-t border-dashed border-accent/50 lg:block" />
            {[
              {
                icon: <UserPlus className="size-5" />,
                step: "01",
                title: "Create your account",
                text: "Register as a Buyer to shop right away, or choose Seller and submit your verification for admin approval.",
              },
              {
                icon: <ClipboardList className="size-5" />,
                step: "02",
                title: "List or browse products",
                text: "Approved sellers publish items for review while buyers search moderated listings by category, price and location.",
              },
              {
                icon: <CreditCard className="size-5" />,
                step: "03",
                title: "Complete a secure transaction",
                text: "Place a purchase request and pay through server-verified Stripe checkout with unique transaction records.",
              },
              {
                icon: <Star className="size-5" />,
                step: "04",
                title: "Receive your product and review",
                text: "Track shipping in your dashboard, confirm delivery once the item arrives and leave one verified review.",
              },
            ].map((item) => (
              <Card key={item.step} className="relative overflow-hidden bg-white p-6 transition hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-secondary to-accent text-white shadow-md shadow-secondary/20">
                    {item.icon}
                  </div>
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold tracking-wider text-secondary">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-semibold text-primary">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-white sm:py-20">
        <div className="pointer-events-none absolute -left-24 top-10 size-80 rounded-full bg-secondary/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 size-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="container-page relative grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Why Bechedaw</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Built for trust, not risky classifieds
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/65">
              No fake products, no untraceable payments and no unverified reviews. Every part of the
              marketplace is protected by server-side validation.
            </p>
            <div className="mt-7 grid max-w-md grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-xl font-bold">{stats.activeListings}</p>
                <p className="mt-0.5 text-[11px] leading-4 text-white/55">Live listings</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-xl font-bold">{stats.verifiedSellers}</p>
                <p className="mt-0.5 text-[11px] leading-4 text-white/55">Verified sellers</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-xl font-bold">{averageRating}</p>
                <p className="mt-0.5 text-[11px] leading-4 text-white/55">Average rating</p>
              </div>
            </div>
            <Link
              href="/about"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
            >
              Learn about our mission <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: <BadgeCheck className="size-5" />,
                title: "Verified Sellers",
                text: "Seller accounts are reviewed by admins before selling access is unlocked.",
              },
              {
                icon: <ShieldCheck className="size-5" />,
                title: "Moderated Listings",
                text: "Every listing stays pending until an admin approves it for the public marketplace.",
              },
              {
                icon: <CreditCard className="size-5" />,
                title: "Secure Payments",
                text: "The server derives every payment amount and verifies Stripe webhooks before confirming orders.",
              },
              {
                icon: <MessageSquareText className="size-5" />,
                title: "Community Reviews",
                text: "Only buyers with delivered orders can submit a single honest review per purchase.",
              },
              {
                icon: <Bot className="size-5" />,
                title: "AI Shopping Assistant",
                text: "Ask our Gemini-powered assistant to find real listings, compare conditions and understand how Bechedaw works.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:border-accent/30 hover:bg-white/[0.08]"
              >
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
        <section className="bg-surface/60 py-16 sm:py-20">
          <div className="container-page">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Community voices</p>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                  Recent buyer reviews
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Real feedback from buyers after their orders were delivered.
                </p>
              </div>
              <div className="flex items-center gap-4 rounded-2xl border border-border bg-white px-5 py-4 shadow-sm">
                <div>
                  <p className="text-3xl font-bold tracking-tight text-primary">{averageRating}</p>
                  <p className="text-[11px] font-medium text-muted">out of 5</p>
                </div>
                <div>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`size-4 ${
                          i < Math.round(stats.avgRating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-border"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {stats.reviews} verified review{stats.reviews === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-9 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {reviews.map((review) => (
                <Card key={review._id} className="flex flex-col bg-white p-5 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`size-3.5 ${
                            i < review.rating ? "fill-amber-400 text-amber-400" : "text-border"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium text-muted">{formatDate(review.createdAt)}</span>
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-6 text-foreground/85">“{review.comment}”</p>
                  <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-secondary to-primary text-[11px] font-bold text-white">
                      {reviewerInitials(review.reviewer?.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-primary">
                        {review.reviewer?.name || "Bechedaw buyer"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {review.listingTitle || review.seller?.businessName || "Verified purchase"}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-secondary">
              <HelpCircle className="size-3.5" /> Help center
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Questions, answered
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
              Everything you need to know before your first order or listing. Still unsure? Our team is here to help.
            </p>
            <Link
              href="/contact"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
            >
              Contact support <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {FAQS.map((faq, index) => (
              <details
                key={faq.question}
                open={index === 0}
                className="group rounded-2xl border border-border bg-white px-5 transition open:border-accent/50 open:shadow-sm"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-secondary transition-transform group-open:rotate-90">
                    <ChevronRight className="size-4" />
                  </span>
                </summary>
                <p className="pb-5 pr-8 text-sm leading-6 text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page pb-16 sm:pb-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-secondary via-secondary to-primary p-8 text-white sm:p-12">
          <div className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-accent/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 size-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <Badge className="bg-white/15 text-white">For sellers</Badge>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Turn your unused items into sales
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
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
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: <Store className="size-4" />, title: "Seller dashboard", text: "Listings, orders and earnings in one place." },
                { icon: <BadgeCheck className="size-4" />, title: "Admin-reviewed store", text: "Approval keeps the marketplace trusted." },
                { icon: <PackageCheck className="size-4" />, title: "Simple fulfilment", text: "Ship paid orders and mark delivery." },
                { icon: <Sparkles className="size-4" />, title: "Free to apply", text: "Send your seller application in minutes." },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                  <span className="grid size-8 place-items-center rounded-xl bg-white/15 text-white">
                    {item.icon}
                  </span>
                  <p className="mt-3 text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-[11px] leading-4 text-white/65">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

