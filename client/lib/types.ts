export type Role = "admin" | "user" | "seller";

export interface User {
  _id: string;
  id: string;
  name: string;
  email: string;
  role: Role;
  sellerStatus?: "pending" | "approved" | "rejected" | "suspended" | null;
  isBanned?: boolean;
  phone?: string;
  address?: string;
  profileImage?: string;
  image?: string;
  businessName?: string;
  businessDescription?: string;
  premiumPlan?: "premium" | "free" | string | null;
  premiumPlanName?: string | null;
  premiumUntil?: string | null;
  premiumStartedAt?: string | null;
  wishlist?: string[];
  createdAt?: string;
}

export interface Category {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  isActive: boolean;
  listingCount?: number;
}

export interface Listing {
  _id: string;
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: string | Category;
  condition: "new" | "like-new" | "used" | "refurbished";
  location: string;
  sellerId: string;
  status: string;
  isActive?: boolean;
  activatedAt?: string | null;
  deactivatedAt?: string | null;
  deactivatedReason?: string | null;
  isFeatured: boolean;
  views: number;
  createdAt: string;
  updatedAt?: string;
  category?: Partial<Category>;
  seller?: Partial<User>;
  sellerRating?: number;
  sellerReviewCount?: number;
}

export interface Order {
  _id: string;
  buyerId: string;
  sellerId: string;
  listingId: string;
  amount: number;
  status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled" | "refunded";
  paymentStatus: "unpaid" | "paid" | "failed" | "refunded";
  paymentMethod?: "cod" | "stripe";
  shippingAddress: string;
  shippingPhone?: string;
  snapshot?: { title: string; images: string[]; price: number; condition: string; location: string };
  timeline?: { status: string; note?: string; at: string }[];
  createdAt: string;
  updatedAt?: string;
  buyer?: Partial<User>;
  seller?: Partial<User>;
  listing?: Partial<Listing>;
}

export interface Review {
  _id: string;
  orderId: string;
  reviewerId: string;
  sellerId: string;
  listingId: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewer?: { name: string; profileImage?: string };
  seller?: { name: string; businessName?: string };
  listingTitle?: string;
}

export interface Payment {
  _id: string;
  orderId: string | Partial<Order>;
  transactionId: string;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
  order?: Partial<Order>;
  buyer?: Partial<User>;
  seller?: Partial<User>;
}

export interface SubscriptionStatus {
  plan: "free" | "premium";
  planId: string;
  planName: string;
  planDescription: string;
  planActive: boolean;
  premiumActive: boolean;
  premiumUntil: string | null;
  freeListingLimit: number;
  maxActiveListings: number | null;
  publishedListings: number;
  activeListings: number;
  inactiveListings: number;
  totalListings: number;
  remainingFree: number;
  canPublish: boolean;
  canActivate: boolean;
  priceBdt: number;
  durationDays: number;
  stripeConfigured: boolean;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  priceBdt: number;
  durationDays: number;
  isActive: boolean;
  freeListingLimit: number;
  updatedAt?: string | null;
}

export interface AdminSellerSubscription {
  _id: string;
  name: string;
  email: string;
  businessName: string;
  sellerStatus: string | null;
  isBanned: boolean;
  premiumPlan: string;
  premiumPlanName: string | null;
  premiumActive: boolean;
  subscriptionStatus: "active" | "expired" | "free";
  premiumUntil: string | null;
  premiumStartedAt: string | null;
  premiumUpdatedAt: string | null;
  activeListings: number;
  inactiveListings: number;
  totalListings: number;
  freeListingLimit: number;
  createdAt: string | null;
}

export interface AdminSubscriptionsResponse {
  plan: SubscriptionPlan;
  stats: {
    totalSellers: number;
    activePremium: number;
    expiredPremium: number;
    freeSellers: number;
  };
  sellers: AdminSellerSubscription[];
}

export interface SellerApplication {
  _id: string;
  userId: string;
  businessName: string;
  businessDescription: string;
  nidOrDocument: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedAt?: string;
  user?: Partial<User>;
}
