"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { apiFetch, buildQuery } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { ordersPathForRole } from "@/lib/roles";
import type { Category, Listing } from "@/lib/types";
import { ListingCard, ListingGridSkeleton } from "@/components/listing-card";
import { EmptyState, ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CONDITION_LABELS } from "@/lib/format";

interface ListingsResponse {
  items: Listing[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

interface FilterState {
  q: string;
  condition: string;
  minPrice: string;
  maxPrice: string;
  location: string;
  sort: string;
  category: string;
}

const EMPTY_FILTERS: FilterState = {
  q: "",
  condition: "",
  minPrice: "",
  maxPrice: "",
  location: "",
  sort: "newest",
  category: "",
};

function parseSearchParams(key: string): FilterState {
  const sp = new URLSearchParams(key);
  return {
    q: sp.get("q") || "",
    condition: sp.get("condition") || "",
    minPrice: sp.get("minPrice") || "",
    maxPrice: sp.get("maxPrice") || "",
    location: sp.get("location") || "",
    sort: sp.get("sort") || "newest",
    category: sp.get("category") || "",
  };
}

export default function ListingsBrowser({ lockedCategoryId }: { lockedCategoryId?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: session } = authClient.useSession();
  const ordersPath = ordersPathForRole((session?.user as { role?: string } | undefined)?.role);
  const paramsKey = searchParams.toString();

  const parsed = useMemo(() => parseSearchParams(paramsKey), [paramsKey]);
  const page = Math.max(1, Number(new URLSearchParams(paramsKey).get("page")) || 1);
  const categoryId = lockedCategoryId || parsed.category;

  const [filters, setFilters] = useState<FilterState>(parsed);
  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<ListingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    // Keep the form fields aligned with URL query changes (back/forward, navbar search).
    const next = parseSearchParams(paramsKey);
    const timer = window.setTimeout(() => setFilters(next), 0);
    return () => window.clearTimeout(timer);
  }, [paramsKey]);

  useEffect(() => {
    let active = true;
    apiFetch<{ categories: Category[] }>("/api/categories")
      .then((res) => {
        if (active) setCategories(res.categories || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams(paramsKey);
    const query = {
      q: sp.get("q") || undefined,
      category: lockedCategoryId || sp.get("category") || undefined,
      condition: sp.get("condition") || undefined,
      minPrice: sp.get("minPrice") || undefined,
      maxPrice: sp.get("maxPrice") || undefined,
      location: sp.get("location") || undefined,
      sort: sp.get("sort") || "newest",
      page,
      limit: 9,
    };
    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setError("");
    });
    apiFetch<ListingsResponse>(`/api/listings${buildQuery(query)}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err: Error) => {
        if (active) setError(err.message || "Failed to load listings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [paramsKey, lockedCategoryId, page, refreshKey]);

  const activeCategory = categories.find((c) => c._id === categoryId);

  function pushQuery(next: FilterState, nextPage = 1) {
    const query: Record<string, string | number | undefined> = {
      q: next.q.trim() || undefined,
      category: lockedCategoryId ? undefined : next.category || undefined,
      condition: next.condition || undefined,
      minPrice: next.minPrice || undefined,
      maxPrice: next.maxPrice || undefined,
      location: next.location.trim() || undefined,
      sort: next.sort !== "newest" ? next.sort : undefined,
      page: nextPage > 1 ? nextPage : undefined,
    };
    const qs = buildQuery(query);
    router.push(`${pathname}${qs}`);
    setShowFilters(false);
  }

  function submitFilters(event: React.FormEvent) {
    event.preventDefault();
    if (
      filters.minPrice &&
      filters.maxPrice &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setError("Minimum price cannot be greater than maximum price");
      return;
    }
    pushQuery(filters, 1);
  }

  function resetFilters() {
    setFilters({ ...EMPTY_FILTERS, category: lockedCategoryId || "" });
    router.push(pathname);
  }

  function goToPage(nextPage: number) {
    const sp = new URLSearchParams(paramsKey);
    if (nextPage <= 1) sp.delete("page");
    else sp.set("page", String(nextPage));
    const qs = sp.toString();
    router.push(`${pathname}${qs ? `?${qs}` : ""}`);
  }

  function removeFilter(key: keyof FilterState) {
    const next = { ...parsed, [key]: key === "sort" ? "newest" : "" };
    setFilters(next);
    pushQuery(next, 1);
  }

  const activeChips: { key: keyof FilterState; label: string }[] = [];
  if (parsed.q) activeChips.push({ key: "q", label: `Search: ${parsed.q}` });
  if (parsed.condition)
    activeChips.push({ key: "condition", label: CONDITION_LABELS[parsed.condition] || parsed.condition });
  if (parsed.minPrice) activeChips.push({ key: "minPrice", label: `Min ৳${parsed.minPrice}` });
  if (parsed.maxPrice) activeChips.push({ key: "maxPrice", label: `Max ৳${parsed.maxPrice}` });
  if (parsed.location) activeChips.push({ key: "location", label: `Location: ${parsed.location}` });

  const total = data?.total || 0;
  const pages = data?.pages || 1;

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">
          {lockedCategoryId ? "Category" : "Marketplace"}
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-primary">
          {lockedCategoryId ? activeCategory?.name || "Category Listings" : "Browse Listings"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          {lockedCategoryId
            ? activeCategory?.description || "Explore moderated listings in this category."
            : "Find quality pre-owned items from verified sellers. Filter by category, price, condition and location."}
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[270px_1fr]">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Button
            variant="outline"
            className="mb-3 w-full lg:hidden"
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal /> {showFilters ? "Hide Filters" : "Show Filters"}
          </Button>

          <Card className={`${showFilters ? "block" : "hidden"} p-1 lg:block`}>
            <form onSubmit={submitFilters} className="space-y-4 p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Filter className="size-4 text-secondary" /> Filters
                </h2>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-secondary hover:underline cursor-pointer"
                >
                  Reset
                </button>
              </div>

              <div>
                <Label htmlFor="filter-q">Keyword</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input
                    id="filter-q"
                    value={filters.q}
                    onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                    placeholder="Search title or description"
                    className="pl-9"
                  />
                </div>
              </div>

              {!lockedCategoryId && (
                <div>
                  <Label htmlFor="filter-category">Category</Label>
                  <Select
                    id="filter-category"
                    value={filters.category}
                    onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                  >
                    <option value="">All categories</option>
                    {categories.map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div>
                <Label htmlFor="filter-condition">Condition</Label>
                <Select
                  id="filter-condition"
                  value={filters.condition}
                  onChange={(e) => setFilters({ ...filters, condition: e.target.value })}
                >
                  <option value="">Any condition</option>
                  {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="filter-min">Min Price (৳)</Label>
                  <Input
                    id="filter-min"
                    type="number"
                    min={0}
                    value={filters.minPrice}
                    onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
                    placeholder="0"
                  />
                </div>
                <div>
                  <Label htmlFor="filter-max">Max Price (৳)</Label>
                  <Input
                    id="filter-max"
                    type="number"
                    min={0}
                    value={filters.maxPrice}
                    onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                    placeholder="Any"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="filter-location">Location</Label>
                <Input
                  id="filter-location"
                  value={filters.location}
                  onChange={(e) => setFilters({ ...filters, location: e.target.value })}
                  placeholder="e.g. Dhaka"
                />
              </div>

              <div>
                <Label htmlFor="filter-sort">Sort by</Label>
                <Select
                  id="filter-sort"
                  value={filters.sort}
                  onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                >
                  <option value="newest">Newest first</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="popular">Most viewed</option>
                </Select>
              </div>

              <Button type="submit" variant="secondary" className="w-full">
                Apply Filters
              </Button>
            </form>
          </Card>

          <Card className="mt-4 hidden p-4 lg:block">
            <h3 className="text-sm font-semibold text-primary">Buying safely</h3>
            <p className="mt-2 text-xs leading-5 text-muted">
              Always pay through Bechedaw checkout. Payments are verified on our server and orders can
              be tracked from your dashboard.
            </p>
            <Link href={ordersPath} className="mt-3 inline-block text-xs font-semibold text-secondary hover:underline">
              Go to my purchases →
            </Link>
          </Card>
        </div>

        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <SlidersHorizontal className="size-4 text-secondary" />
                {loading ? "Loading..." : `${total} listing${total === 1 ? "" : "s"} found`}
              </span>
              {activeCategory && (
                <Badge variant="secondary">{activeCategory.name}</Badge>
              )}
            </div>
            {pages > 1 && (
              <span className="text-xs text-muted">
                Page {page} of {pages}
              </span>
            )}
          </div>

          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => removeFilter(chip.key)}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground transition hover:border-accent cursor-pointer"
                >
                  {chip.label}
                  <X className="size-3" />
                </button>
              ))}
            </div>
          )}

          {error && !loading ? (
            <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
          ) : loading ? (
            <ListingGridSkeleton count={6} />
          ) : data && data.items.length > 0 ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((listing) => (
                  <ListingCard key={listing._id} listing={listing} />
                ))}
              </div>

              {pages > 1 && (
                <div className="mt-9 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Previous page"
                    disabled={page <= 1}
                    onClick={() => goToPage(page - 1)}
                  >
                    <ChevronLeft /> Prev
                  </Button>
                  {Array.from({ length: pages })
                    .map((_, i) => i + 1)
                    .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
                    .map((n, idx, arr) => (
                      <span key={n} className="flex items-center gap-2">
                        {idx > 0 && n - (arr[idx - 1] || 0) > 1 && (
                          <span className="text-xs text-muted">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => goToPage(n)}
                          aria-current={n === page ? "page" : undefined}
                          className={`size-9 rounded-lg text-sm font-semibold transition cursor-pointer ${
                            n === page
                              ? "bg-secondary text-white"
                              : "border border-border bg-white text-foreground hover:bg-surface"
                          }`}
                        >
                          {n}
                        </button>
                      </span>
                    ))}
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Next page"
                    disabled={page >= pages}
                    onClick={() => goToPage(page + 1)}
                  >
                    Next <ChevronRight />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={<Search className="size-6" />}
              title="No listings match your filters"
              description="Try broadening your search, removing price limits or exploring another category."
              action={
                <Button variant="secondary" onClick={resetFilters}>
                  Clear all filters
                </Button>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
