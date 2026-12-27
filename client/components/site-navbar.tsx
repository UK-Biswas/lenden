"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  Store,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { clearAuthToken } from "@/lib/api";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/listings", label: "Browse Listings" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as
    | {
        name?: string | null;
        email?: string | null;
        image?: string | null;
        profileImage?: string | null;
        role?: string;
        sellerStatus?: string | null;
      }
    | undefined;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const role = user?.role || "user";
  const dashboardPath =
    role === "admin" ? "/dashboard/admin" : role === "seller" ? "/dashboard/seller" : "/dashboard/user";
  const ordersPath =
    role === "seller" ? "/dashboard/seller/purchases" : role === "admin" ? "/dashboard/admin/orders" : "/dashboard/user/orders";
  const profilePath =
    role === "seller" ? "/dashboard/seller/profile" : role === "admin" ? "/dashboard/admin/profile" : "/dashboard/user/profile";
  const avatar = user?.profileImage || user?.image;

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/listings?q=${encodeURIComponent(q)}` : "/listings");
    setMobileOpen(false);
  }

  async function logout() {
    await authClient.signOut();
    clearAuthToken();
    setProfileOpen(false);
    setMobileOpen(false);
    toast.success("Logged out successfully");
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-white/95 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname === link.href
                  ? "bg-surface-2 text-secondary"
                  : "text-muted hover:bg-surface hover:text-primary"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <form onSubmit={submitSearch} className="relative ml-auto hidden max-w-xs flex-1 md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm outline-none transition focus:border-secondary focus:bg-white focus:ring-2 focus:ring-accent/25"
          />
        </form>

        <div className="hidden items-center gap-2 md:flex">
          {isPending ? (
            <div className="h-9 w-24 animate-pulse rounded-xl bg-surface-2" />
          ) : user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-border bg-white p-1.5 pr-2.5 text-sm transition hover:bg-surface cursor-pointer"
                aria-label="User menu"
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt={user.name || "Profile"} className="size-8 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-8 place-items-center rounded-lg bg-primary text-xs font-bold text-white">
                    {(user.name || user.email || "U").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="max-w-24 truncate font-medium">{user.name || "Account"}</span>
                <ChevronDown className="size-4 text-muted" />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-white p-1.5 shadow-xl">
                    <div className="border-b border-border px-3 py-2 text-xs text-muted">
                      <p className="truncate font-semibold text-foreground">{user.name}</p>
                      <p className="truncate">{user.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-surface-2 px-2 py-0.5 font-semibold capitalize text-secondary">
                        {role}
                      </span>
                    </div>
                    <Link href={dashboardPath} onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface">
                      <LayoutDashboard className="size-4 text-muted" /> Dashboard
                    </Link>
                    {role === "seller" && user?.sellerStatus === "approved" && (
                      <Link href="/dashboard/seller/listings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface">
                        <Store className="size-4 text-muted" /> My Listings
                      </Link>
                    )}
                    <Link href={ordersPath} onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface">
                      <Package className="size-4 text-muted" /> My Orders
                    </Link>
                    <Link href={profilePath} onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface">
                      <Settings className="size-4 text-muted" /> Profile Settings
                    </Link>
                    <button type="button" onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-destructive hover:bg-red-50 cursor-pointer">
                      <LogOut className="size-4" /> Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Button variant="outline" onClick={() => router.push("/login")}>
                Login
              </Button>
              <Button variant="secondary" onClick={() => router.push("/register")}>
                Register
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="ml-auto grid size-10 place-items-center rounded-xl border border-border md:ml-0 lg:hidden cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-white px-4 pb-5 pt-3 lg:hidden">
          <form onSubmit={submitSearch} className="relative mb-3 md:hidden">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
              className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm outline-none"
            />
          </form>
          <nav className="grid gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium",
                  pathname === link.href ? "bg-surface-2 text-secondary" : "text-muted hover:bg-surface"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid gap-2 border-t border-border pt-3 md:hidden">
            {user ? (
              <>
                <Button variant="outline" onClick={() => { setMobileOpen(false); router.push(dashboardPath); }}>
                  Dashboard
                </Button>
                {role === "seller" && user?.sellerStatus === "approved" && (
                  <Button variant="outline" onClick={() => { setMobileOpen(false); router.push("/dashboard/seller/listings"); }}>
                    My Listings
                  </Button>
                )}
                <Button variant="outline" onClick={() => { setMobileOpen(false); router.push(ordersPath); }}>
                  My Orders
                </Button>
                <Button variant="outline" onClick={() => { setMobileOpen(false); router.push(profilePath); }}>
                  Profile Settings
                </Button>
                <Button variant="destructive-outline" onClick={logout}>
                  Logout
                </Button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => { setMobileOpen(false); router.push("/login"); }}>
                  Login
                </Button>
                <Button variant="secondary" onClick={() => { setMobileOpen(false); router.push("/register"); }}>
                  Register
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
