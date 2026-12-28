"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronRight,
  FileCheck2,
  FolderTree,
  Heart,
  LayoutDashboard,
  ListChecks,
  ListOrdered,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tags,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { clearAuthToken } from "@/lib/api";
import { Logo } from "@/components/logo";
import NotificationBell from "@/components/dashboard/notification-bell";
import { cn } from "@/lib/utils";

export interface DashboardUser {
  name: string;
  email: string;
  role: "user" | "seller" | "admin";
  sellerStatus?: string | null;
  profileImage?: string | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  exact?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

function navGroupsFor(role: DashboardUser["role"]): NavGroup[] {
  if (role === "admin") {
    return [
      {
        title: "Overview",
        items: [{ href: "/dashboard/admin", label: "Overview", icon: <LayoutDashboard className="size-4" />, exact: true }],
      },
      {
        title: "Management",
        items: [
          { href: "/dashboard/admin/users", label: "Manage Users", icon: <Users className="size-4" /> },
          { href: "/dashboard/admin/listings", label: "Manage Listings", icon: <Package className="size-4" /> },
          { href: "/dashboard/admin/sellers", label: "Manage Sellers", icon: <FileCheck2 className="size-4" /> },
          { href: "/dashboard/admin/categories", label: "Categories", icon: <FolderTree className="size-4" /> },
          { href: "/dashboard/admin/reviews", label: "Reviews", icon: <Star className="size-4" /> },
          {
            href: "/dashboard/admin/subscriptions",
            label: "Subscription Management",
            icon: <Sparkles className="size-4" />,
          },
        ],
      },
      {
        title: "Commerce",
        items: [
          { href: "/dashboard/admin/orders", label: "Orders", icon: <ListOrdered className="size-4" /> },
          { href: "/dashboard/admin/transactions", label: "Transactions", icon: <ReceiptText className="size-4" /> },
          { href: "/dashboard/admin/analytics", label: "Platform Statistics", icon: <BarChart3 className="size-4" /> },
        ],
      },
      {
        title: "Account",
        items: [{ href: "/dashboard/admin/profile", label: "Profile", icon: <UserCog className="size-4" /> }],
      },
    ];
  }

  if (role === "seller") {
    return [
      {
        title: "Store",
        items: [
          { href: "/dashboard/seller", label: "Overview", icon: <LayoutDashboard className="size-4" />, exact: true },
          { href: "/dashboard/seller/listings/create", label: "Create Listing", icon: <PackagePlus className="size-4" /> },
          { href: "/dashboard/seller/listings", label: "My Listings", icon: <Store className="size-4" /> },
          { href: "/dashboard/seller/manage", label: "Manage Listings", icon: <ListChecks className="size-4" /> },
        ],
      },
      {
        title: "Sales",
        items: [
          { href: "/dashboard/seller/sales", label: "My Sales", icon: <ShoppingBag className="size-4" /> },
          { href: "/dashboard/seller/purchases", label: "My Purchases", icon: <Package className="size-4" /> },
          { href: "/dashboard/seller/payments", label: "Payment History", icon: <ReceiptText className="size-4" /> },
        ],
      },
      {
        title: "Account",
        items: [
          { href: "/dashboard/seller/subscription", label: "Subscription", icon: <Sparkles className="size-4" /> },
          { href: "/dashboard/seller/profile", label: "Profile", icon: <UserCog className="size-4" /> },
        ],
      },
    ];
  }

  return [
    {
      title: "Buyer",
      items: [
        { href: "/dashboard/user", label: "Overview", icon: <LayoutDashboard className="size-4" />, exact: true },
        { href: "/dashboard/user/orders", label: "My Orders", icon: <Package className="size-4" /> },
        { href: "/dashboard/user/reviews", label: "My Reviews", icon: <Star className="size-4" /> },
        { href: "/dashboard/user/payments", label: "Payment History", icon: <ReceiptText className="size-4" /> },
        { href: "/dashboard/user/wishlist", label: "Wishlist", icon: <Heart className="size-4" /> },
        { href: "/dashboard/user/profile", label: "Profile", icon: <UserCog className="size-4" /> },
      ],
    },
    {
      title: "Grow with Bechedaw",
      items: [{ href: "/dashboard/user/become-seller", label: "Become a Seller", icon: <Tags className="size-4" /> }],
    },
  ];
}

const ROLE_LABELS: Record<DashboardUser["role"], string> = {
  user: "Buyer",
  seller: "Seller",
  admin: "Admin",
};

export default function DashboardShell({
  user,
  children,
}: {
  user: DashboardUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const groups = navGroupsFor(user.role);

  useEffect(() => {
    Promise.resolve().then(() => setMobileOpen(false));
  }, [pathname]);

  async function logout() {
    await authClient.signOut();
    clearAuthToken();
    toast.success("Logged out successfully");
    router.push("/login");
    router.refresh();
  }

  const initials = (user.name || user.email || "U")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col bg-primary text-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Logo light />
        <button
          type="button"
          className="grid size-9 place-items-center rounded-lg text-white/70 hover:bg-white/10 lg:hidden cursor-pointer"
          onClick={() => setMobileOpen(false)}
          aria-label="Close dashboard menu"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="px-4 py-4">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          {user.profileImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.profileImage} alt={user.name} className="size-10 rounded-xl object-cover" />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-bold text-white">
              {initials}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/55">
              <ShieldCheck className="size-3" />
              {ROLE_LABELS[user.role]} account
            </p>
          </div>
        </div>
        {user.role === "seller" && (
          <div
            className={cn(
              "mt-2 rounded-xl px-3 py-2 text-[11px] font-semibold",
              user.sellerStatus === "approved"
                ? "bg-emerald-500/15 text-emerald-300"
                : user.sellerStatus === "suspended"
                  ? "bg-red-500/15 text-red-300"
                  : "bg-amber-500/15 text-amber-300"
            )}
          >
            {user.sellerStatus === "approved"
              ? "Seller status: Approved"
              : user.sellerStatus === "suspended"
                ? "Seller status: Suspended"
                : "Seller status: Pending approval"}
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-secondary text-white shadow-sm"
                        : "text-white/65 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {active && <ChevronRight className="size-3.5 opacity-70" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-white/65 transition hover:bg-white/10 hover:text-white"
        >
          <Store className="size-4" /> Back to Marketplace
        </Link>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-red-300 transition hover:bg-red-500/15 hover:text-red-200 cursor-pointer"
        >
          <LogOut className="size-4" /> Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-primary/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-10 place-items-center rounded-xl border border-border text-primary lg:hidden cursor-pointer"
              aria-label="Open dashboard menu"
            >
              <Menu className="size-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {ROLE_LABELS[user.role]} Dashboard
              </p>
              <p className="truncate text-sm font-semibold text-primary">
                {user.role === "admin"
                  ? "Bechedaw administration"
                  : user.role === "seller"
                    ? "Seller workspace"
                    : "Your Bechedaw activity"}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <NotificationBell />
              <Link
                href="/"
                className="hidden rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-surface sm:inline-block"
              >
                Visit Marketplace
              </Link>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-white p-1.5 pr-3">
                {user.profileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.profileImage} alt={user.name} className="size-8 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-8 place-items-center rounded-lg bg-primary text-[11px] font-bold text-white">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-28 truncate text-xs font-semibold text-primary sm:inline">
                  {user.name}
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1440px]">
            {user.role === "seller" && user.sellerStatus !== "approved" && (
              <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  {user.sellerStatus === "suspended" ? (
                    <>
                      <strong>Seller account suspended.</strong> An administrator suspended your
                      seller account. Your listings are hidden from the marketplace while suspended.
                    </>
                  ) : (
                    <>
                      <strong>Seller approval pending.</strong> Submit your verification details so
                      an admin can approve your seller account and unlock product publishing.
                    </>
                  )}
                </p>
                {user.sellerStatus !== "suspended" && (
                  <Link
                    href="/dashboard/user/become-seller"
                    className="shrink-0 rounded-xl bg-amber-500 px-3.5 py-2 text-center text-xs font-bold text-white transition hover:bg-amber-600"
                  >
                    Complete Verification
                  </Link>
                )}
              </div>
            )}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
