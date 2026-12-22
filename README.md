# Lenden.com — Community Buy & Sell Marketplace

**Buy Smart. Sell Better.**

Lenden.com is a full-stack community buy-and-sell marketplace where buyers discover moderated listings, save wishlists, place purchase requests and pay securely with Stripe, while verified sellers manage storefronts, fulfil orders and grow their reputation through verified buyer reviews.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 16 App Router, TypeScript, Tailwind CSS v4, ShadCN-style UI primitives, Framer Motion, custom charts, Lucide icons, Sonner toasts |
| Auth | Better Auth (email/password + Google + Facebook OAuth), JWT plugin, role-based access control |
| Backend | Node.js, Express 5 (ES Modules), native MongoDB driver, modular `model/controller/route` architecture |
| Database | MongoDB database `lenden` |
| Payments | Stripe Checkout, server-side session verification, signed webhooks |
| Images | ImgBB server-side uploads with type/size validation |
| Chatbot | Floating Next.js chat widget + `/api/chat` route powered by Google Gemini (server-side only) |

## Features

### Public Marketplace
- Dynamic home page with live platform stats, categories, featured and newest listings, reviews and seller call-to-action.
- Browse listings with backend search, category/condition/location/price filters, sorting and pagination.
- Category directory and per-category listing pages.
- Listing details with gallery, description, seller profile and rating, reviews, wishlist toggle and purchase request action.
- About, Contact, Terms & Conditions, Unauthorized and 404/error pages.
- Responsive, mobile-first royal indigo design (`--primary #17152F`, `--secondary #7656E8`, `--accent #A78BFA`).

### Authentication and Roles
- Email/password registration and login, Google and Facebook OAuth buttons side by side.
- Logout and session management through Better Auth.
- Roles: **Buyer** (`user`), **Seller** (`seller`), **Admin** (`admin`).
- Public registration can only create buyers or pending sellers; requesting `admin` is clamped server-side and can never create an administrator.
- Protected dashboard routes with server-side session checks and role layouts redirecting mismatched roles to `/unauthorized`.
- Express APIs verify JWTs through Better Auth JWKS and reload the user from MongoDB on every request, so role changes and bans take effect immediately.

### Buyer Dashboard
- Overview with order, wishlist and spending summaries.
- Purchase Requests: pay, cancel unpaid orders, update shipping address, confirm delivery and review delivered orders.
- Wishlist.
- Profile management.

### Seller Dashboard
- Seller verification application via Become a Seller.
- Overview analytics for approved sellers; clear pending-approval state for unapproved sellers.
- Add Product with ImgBB uploads or image URLs.
- My Products and Manage Listings (edit/resubmit, delete; edits return to admin review).
- Buyer Requests: view orders, mark paid orders shipped, mark deliveries complete.
- Subscription page (account status and sales/payment history — no invented subscription pricing).
- Profile and My Purchases.

### Admin Dashboard
- Overview with aggregated platform metrics and recent orders.
- Manage Users: search/filter, ban/unban, promote buyers to approved sellers.
- Manage Products: moderation (approve/reject), feature/unfeature, archive/delete, filters.
- Seller Requests: review business applications and approve/reject pending seller accounts, inspect seller details.
- Orders: filter by status/payment/date/search, view details and timeline, mark delivered or cancel unpaid orders, refund paid orders.
- Transactions: verified payment ledger with totals and status filters.
- Platform Statistics: MongoDB aggregation analytics and charts.
- Categories: create, edit, activate/deactivate and delete categories.
- Reviews: filter by rating and remove abusive reviews.
- Profile.

### Chatbot (Mandatory)
- Floating chat launcher mounted once in the root layout.
- Next.js `/api/chat` route verifies the Better Auth session, uses `lib/ai/website-context`, and calls Gemini server-side with `GEMINI_API_KEY` (never exposed as `NEXT_PUBLIC_*`).
- Sends at most the last 12 messages, each truncated to 2000 characters.
- Includes live approved listing context fetched from Express `/api/ai/context`; never invents listings, prices or policies.
- Loading, error, login prompt and optional public rate-limiting (20 requests/minute/IP when `CHATBOT_REQUIRE_AUTH=false`).
- No duplicate Gemini endpoint exists on Express.

### Payments and Orders
- Order flow: `pending → confirmed → shipped → delivered`, with `cancelled` and `refunded` as closed states.
- Payment status tracked separately: `unpaid`, `paid`, `failed`, `refunded`.
- Stripe checkout amount is derived server-side from the order; frontend success alone is never trusted.
- Webhook signatures verified; verified transactions stored in the `payments` collection.
- Duplicate payments/orders prevented; cancelled, refunded or already-paid orders cannot be paid again.
- Reviews are allowed only by the buyer after a delivered order, once per order, with 1–5 star rating and comment.

## Project Structure

```text
lenden/
├── client/                     # Next.js App Router application (nested git repo)
│   ├── app/
│   │   ├── (site)/             # Public pages
│   │   ├── api/chat/           # Secure Gemini chat route
│   │   ├── dashboard/          # Buyer, seller and admin dashboards
│   │   └── ...
│   ├── components/             # UI primitives, listings, dashboard and chatbot components
│   ├── lib/                    # Auth, API client, types, formatting, website context
│   └── .env.example
└── server/                     # Express ES Modules API (root git repo)
    ├── server.js               # Entry point
    ├── src/
    │   ├── app.js              # Express app and route mounting
    │   ├── config/             # DB connection and idempotent initialization/seed
    │   ├── middleware/         # JWT verification, RBAC, DB middleware
    │   └── modules/            # category, listing, order, payment, review, seller, stats, upload, user
    ├── eslint.config.js
    └── .env.example
```

## Getting Started

### Prerequisites
- Node.js 20+ (tested on Node 24)
- MongoDB database named `lenden` (local MongoDB or MongoDB Atlas)
- Required third-party credentials for full functionality: Better Auth database URL/secret, Stripe, ImgBB, Google Gemini, and optionally Google/Facebook OAuth apps.

### 1. Server Setup

```bash
cd server
npm install
cp .env.example .env
# Edit .env with your real values
npm run dev
```

The API runs at `http://localhost:5000` by default. On startup it connects to MongoDB, idempotently initializes collections/indexes, seeds default categories and default accounts if they do not exist.

To populate the marketplace with sample approved listings, featured products, delivered orders and buyer reviews for the homepage and dashboards, run:

```bash
cd server
npm run seed
```

The seed is idempotent and keyed, so re-running it does not duplicate records or overwrite edits made by users or admins.

### 2. Client Setup

```bash
cd client
npm install
cp .env.example .env
# Edit .env with your real values
npm run dev
```

The app runs at `http://localhost:3000`.

### Scripts

**Server** (`server/`):
- `npm run dev` - start with nodemon
- `npm start` - start production server
- `npm run seed` - add sample marketplace listings, orders, payments and reviews (idempotent)
- `npm run lint` - ESLint (root `eslint.config.js`, ignores `node_modules/**`)

**Client** (`client/`):
- `npm run dev` — start Next.js dev server
- `npm run build` — production build
- `npm start` — start production server
- `npm run lint` — ESLint (clean)
- `npm run typecheck` — TypeScript check

## Environment Variables

Never commit `.env` files. See `client/.env.example` and `server/.env.example` for full templates.

**Client (`client/.env`)**
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_DB_URL`
- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_BASE_URL`, `BACKEND_API_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`
- `GEMINI_API_KEY`, `GEMINI_MODEL`, `CHATBOT_REQUIRE_AUTH`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (optional)

**Server (`server/.env`)**
- `PORT`, `NODE_ENV`, `CLIENT_URL`, `DB_NAME`, `MONGODB_URI`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `BUYER_PASSWORD`, `SELLER_PASSWORD` (optional seed overrides)
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY`
- `IMGBB_API_KEY`

## Seeded Test Accounts

Initialization seeds these accounts only when missing (override passwords via server environment variables):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@lenden.com` | `Admin@123` |
| Buyer | `buyer@lenden.com` | `Buyer@123` |
| Seller (approved) | `seller@lenden.com` | `Seller@123` |

Change these credentials for any real deployment.

## API Overview

- `GET /api/health`, `GET /api/stats/public`, `GET /api/ai/context`
- `/api/categories` (public active list; admin CRUD on `/api/categories/all`, `/`, `/:id`)
- `/api/listings` (public browse/search/filter, `featured`, `context`, detail; seller CRUD; admin moderation)
- `/api/seller/listings`, `/api/seller/orders`, `/api/seller/payments`
- `/api/users/me`, `/api/users/me/stats`, `/api/users/wishlist`
- `/api/orders` (buyer/seller/admin order flow)
- `/api/payments/checkout`, `/api/payments/verify`, `/api/payments/mine`, `/api/payments/webhook`
- `/api/reviews` (+ `/me`, `/seller/:sellerId`; admin moderation)
- `/api/seller-applications` (apply/status)
- `/api/stats/admin`, `/api/stats/seller`
- `/api/uploads/image`
- `/api/admin/{users,listings,orders,payments,reviews,sellers}`

## Security Notes
- Role and ownership checks are enforced server-side on every protected endpoint.
- Admin role can never be self-assigned during public registration.
- Banned users are blocked by JWT middleware immediately.
- Stripe webhook uses raw body signature verification.
- Secrets stay server-side; the Gemini key and ImgBB key are never sent to the browser.
- API errors return generic messages for unexpected 500 errors.

## Verification Performed
- Express ESLint clean; client ESLint and TypeScript clean; Next.js production build succeeds.
- Automated API smoke tests verified: seeded auth and JWT issuance, RBAC denials, admin-clamp signup, pending-seller restriction, category CRUD, listing moderation/edit/resubmit, search/featured, wishlist, order creation/cancellation guards, review eligibility, Stripe-missing graceful error, admin lists/aggregation, public stats, AI context, chatbot auth requirement, ban/unban.
- All buyer/seller/admin dashboard routes render with the correct session and redirect unauthenticated or wrong-role users.
- Real Google/Facebook OAuth, Stripe checkout/webhooks/refunds, ImgBB uploads and live Gemini replies require the corresponding project credentials to be configured in `client/.env` and `server/.env`.
