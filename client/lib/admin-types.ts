export interface AdminStats {
  totals: {
    totalAccounts: number;
    totalUsers: number;
    totalSellers: number;
    pendingSellers: number;
    approvedSellers: number;
    bannedUsers: number;
    totalListings: number;
    activeListings: number;
    pendingListings: number;
    soldListings: number;
    totalOrders: number;
    totalRevenue: number;
    paidTransactionsVolume: number;
    transactions: number;
    pendingApplications: number;
  };
  usersByRole: Record<string, number>;
  sellerStatuses: Record<string, number>;
  listingsByStatus: Record<string, number>;
  ordersByStatus: Record<string, number>;
  applicationsByStatus: Record<string, number>;
  popularCategories: {
    categoryId?: string;
    name: string;
    listingCount: number;
    approvedCount: number;
  }[];
  monthlyListings: { month: string; listings: number }[];
  monthlyOrders: { month: string; orders: number; revenue: number }[];
  monthlyApplications: {
    month: string;
    applications: number;
    approved: number;
    rejected: number;
  }[];
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export function monthLabel(value: string) {
  const [year, month] = value.split("-");
  if (!year || !month) return value;
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-GB", {
    month: "short",
    year: "2-digit",
  });
}
