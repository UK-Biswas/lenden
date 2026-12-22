"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, PackageOpen } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category } from "@/lib/types";
import { EmptyState, ErrorState } from "@/components/states";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function CategoriesGrid() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<{ categories: Category[] }>("/api/categories")
      .then((res) => {
        if (active) setCategories(res.categories || []);
      })
      .catch((err: Error) => {
        if (active) setError(err.message || "Failed to load categories");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Explore</p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-primary">All Categories</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Browse every active category on Lenden.com and jump straight into the listings you care about.
        </p>
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="aspect-[16/9] rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </Card>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<PackageOpen className="size-6" />}
            title="No active categories"
            description="Categories added by the admin team will appear here."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <Link key={category._id} href={`/categories/${category._id}`} className="group">
                <Card className="h-full overflow-hidden transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-accent/60 group-hover:shadow-lg">
                  <div className="relative aspect-[16/9] overflow-hidden bg-surface-2">
                    {category.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={category.image}
                        alt={category.name}
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="grid size-full place-items-center bg-gradient-to-br from-surface-2 to-accent/30 text-2xl font-bold text-secondary">
                        {category.name.slice(0, 1)}
                      </div>
                    )}
                    <Badge variant="accent" className="absolute right-3 top-3 bg-white/95">
                      {category.listingCount || 0} listing{category.listingCount === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-semibold text-primary group-hover:text-secondary">
                        {category.name}
                      </h2>
                      <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-secondary" />
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">
                      {category.description || "Explore listings in this category."}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
