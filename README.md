# Lenden.com - Community Buy & Sell Marketplace

**Buy Smart. Sell Better.**

Lenden.com is a full-stack community buy-and-sell marketplace where buyers discover moderated listings, save wishlists, place purchase requests and pay securely with Stripe, while verified sellers manage storefronts, fulfil orders and grow their reputation through verified buyer reviews.

## Live URL

- **Local application:** http://localhost:3000
- **Local API:** http://localhost:5000
- **Production:** Add the deployed frontend URL here after deployment (for example a Vercel client + Render/Railway Express API + MongoDB Atlas).

## Purpose

Lenden.com gives a community a trusted place to trade new and pre-owned goods. Sellers are reviewed before they can publish, every listing is moderated by an administrator, payments are verified server-side with Stripe, and buyers can only review sellers after a delivered order.

## Tech Stack and Key npm Packages

| Layer | Technologies / npm packages |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `framer-motion`, `lucide-react`, `sonner` (toasts), `@base-ui/react`, `class-variance-authority`, `next-themes` |
| Auth client | `better-auth` (email/password, Google OAuth, JWT plugin), `mongodb` adapter |
| Backend | Node.js, Express 5, ES Modules, `mongodb` native driver, `dotenv`, `cors`, `jose` (JWKS + JWT verification), `multer` (image upload validation) |
| Payments | `stripe` (hosted Checkout, server-side session verification, signed webhooks, refunds) |
| Images | ImgBB API called server-side only (`IMGBB_API_KEY`) |
| AI Chatbot | `@google/genai` called server-side only in Express with `GEMINI_API_KEY`; Next.js route is a thin authenticated proxy |

## Key Features

### Public Marketplace
- Dynamic home page with live platform stats, categories, featured listings, newest listings, public reviews and seller call-to-action.
- Hero primary CTA "Start Selling" and secondary CTA "Explore Listings".
- Featured listing cards show image, title, short description, price, category, condition badge, location and an explicit "View Details" button.
- 4-step "How Lenden.com Works" section and 5 "Why Choose Lenden.com" benefit cards including the AI Shopping Assistant.
- Framer Motion animations, skeleton loaders (`loading.tsx`, listing/dashboard skeletons) and responsive royal-indigo design.
- Listing browse page with advanced backend search/filter/sort/pagination: keyword search, category, condition, location, min/max price, sorting and pagination.
- Listing details page with gallery, description, price in BDT, condition, location, seller profile and rating, public reviews, wishlist toggle and "Buy Now".
- Category directory and per-category listing pages.
- About, Contact, Terms & Conditions, custom 404, custom error/retry and `/unauthorized` pages.

### Authentication, Roles and Google Login
- Email/password registration and login through Better Auth, plus an optional Google OAuth button shown above the email form when Google credentials are configured.
- Login UI validates the email format and password length, shows loading/error states (inline alert + toast), submits credentials only to the same-origin Better Auth endpoint, never stores passwords in browser storage, and redirects to `/` on success by default (explicit safe `?redirect=` paths are still honored). In non-production builds, the login page shows clearly labeled, dedicated seeded test accounts with a one-click autofill option; this panel is disabled (not rendered or included in the client bundle) in production builds, and real users' credentials are never exposed.
- Registration collects name, email, password, profile image URL and role choice (**Buy** or **Sell**). Passwords must be at least 6 characters and include at least one uppercase and one lowercase letter.
- Roles: **Buyer** (`user`), **Seller** (`seller`), **Admin** (`admin`). The admin role can never be self-assigned.
- **Google login is buyer-only:** Google OAuth-created users are always buyers; the seller registration view hides social sign-up and explains that sellers must register with email. Google is enabled only when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are present in `client/.env`. Backend password validation enforces the same minimum 6 characters plus uppercase/lowercase rule as the registration form.
- JWT authentication: Next.js obtains a short-lived JWT from Better Auth `/api/auth/token`; Express verifies it against the Better Auth JWKS (`jose`) including issuer/audience, then reloads the user from MongoDB so role changes, suspensions and bans take effect immediately.
- Express RBAC middleware: `verifyToken`, `requireRole(...)`, `requireApprovedSeller`.
- Protected dashboard layouts redirect unauthenticated users to `/login` and wrong-role users to `/unauthorized`; pending/suspended sellers see a status gate.

### Buyer Dashboard (`/dashboard/user`)
- Overview cards: **Total Orders Placed**, **Total Amount Spent**, **Wishlist Count**, delivered orders, plus Recent Orders and Recent Reviews.
- Orders list (`/dashboard/user/orders`) and order details (`/dashboard/user/orders/[id]`): listing details, seller info, amount, payment status, timeline, receipt download for paid orders, "Mark as Delivered" after shipped, "Leave a Review" after delivered (once per delivered order), cancel unpaid order and update shipping address/mobile before payment. Buyer order views refresh automatically so seller status changes and new timeline entries appear without a manual reload.
- Reviews (`/dashboard/user/reviews`).
- Payment history (`/dashboard/user/payments`).
- Wishlist, become seller (`/dashboard/user/become-seller`) with application form + pending/approved/rejected status; approved users are redirected to the seller dashboard.
- Profile management.

### Seller Dashboard (`/dashboard/seller`)
- Only approved sellers can access the dashboard. Pending sellers see their application status; rejected sellers can reapply; suspended sellers see a suspension notice.
- Overview: **Total Listings** (active/pending/sold breakdown), **Active Listings**, **Total Orders Received**, **Total Sales Revenue**, **Pending Shipments**, total views and recent orders.
- Create listing (`/dashboard/seller/listings/create`) with ImgBB uploads or image URLs (up to 6 images), category, condition, price, location and description validation. New and edited listings go to admin moderation. The form shows free-plan usage and blocks submission with an upgrade link when the backend free listing limit is reached.
- Free plan and Premium limit: approved sellers can publish up to **5 listings for free** (pending, approved or active listings count toward the limit). After 5 published listings, an active Premium subscription is required before posting another listing; this is enforced on the backend for listing creation, resubmission of sold/rejected/removed listings and admin approval, returning `403` with a clear upgrade message. Editing an existing published listing stays allowed.
- Subscription (`/dashboard/seller/subscription`): shows free listing usage, Premium status/expiry, upgrade/extend button using Stripe Checkout and server verification. Lenden Seller Premium costs **BDT 500 for 30 days** by default (configurable with `PREMIUM_PRICE_BDT`); Premium extends `premiumUntil` by 30 days and unlocks unlimited listings while active.
- Image uploads (listings, profile pictures, seller verification documents and category images) are sent as multipart form data to the authenticated Express route `POST /api/uploads/image`; the backend validates file size/MIME/magic bytes, uploads to ImgBB using `IMGBB_API_KEY` and returns the hosted URL, which the existing forms save to MongoDB. The key never reaches the browser.
- My Listings (`/dashboard/seller/listings`) and edit (`/dashboard/seller/listings/[id]/edit`).
- My Sales (`/dashboard/seller/sales`): search/filter orders, see full buyer details (name, email, mobile number and delivery address) along with product, amount and payment status, confirm paid pending orders, mark confirmed orders as shipped, mark shipped orders as delivered and view timeline.
- Payment history (`/dashboard/seller/payments`), purchases (`/dashboard/seller/purchases`, `/dashboard/seller/purchases/[id]`), profile, subscription page.

### Admin Dashboard (`/dashboard/admin`)
- Overview: Total Users, Total Sellers (pending + approved), Total Listings (active/pending/sold), Total Orders, Total Revenue, recent orders and **monthly listing & order trend charts built with MongoDB aggregation**.
- Manage Users (`/dashboard/admin/users`): search by name/email, role filter, view user details with their orders and listings, ban/unban, promote to approved seller.
- Manage Sellers (`/dashboard/admin/sellers`): filter status (pending/all/approved/suspended/rejected), review seller applications, approve/reject pending applications and registered seller accounts, view seller details (listings, sales, revenue), **suspend/reactivate approved sellers** and **ban/unban sellers**. Suspended or banned sellers' listings are hidden from public queries, listing details, AI context and order creation.
- Manage Listings (`/dashboard/admin/listings`): search, status/category/condition filters, sorting, pagination, approve/reject pending listings, feature/unfeature, archive/delete inappropriate listings (order history preserved), and category deletion protection.
- Categories (`/dashboard/admin/categories`): full CRUD (name, description, image, active state); duplicate names return `409`; categories with listings cannot be deleted (UI disables delete and API rejects).
- Orders (`/dashboard/admin/orders`): search by order ID/user, filter by status/payment/date, view details and timeline, cancel unpaid orders, mark delivered, refund paid orders (real Stripe refund when a payment intent is available, local ledger fallback for seeded payments).
- Transactions (`/dashboard/admin/transactions`): payment transaction ID, order ID, buyer, seller, amount, method, status, revenue totals and status filters.
- Reviews (`/dashboard/admin/reviews`): view all reviews, filter by rating and remove abusive/fraudulent reviews.
- Platform Analytics (`/dashboard/admin/analytics`): aggregated charts and stats.
- Profile.

### In-App Notifications and Toasts
- Every dashboard has a notification bell with unread badge, recent notifications, mark-one-read, mark-all-read and click-through links.
- Success/failure actions use Sonner toasts.
- Backend notifications (persisted in MongoDB `notifications`):
  - Sellers are notified when a listing is approved/rejected, when a new order is placed, when an order is paid, when a buyer marks an order delivered, when an order is cancelled/refunded and when Premium is activated.
  - Buyers are notified when a seller application is approved/rejected, on payment success, when a seller confirms an order, when an order ships, when it is marked delivered and on refunds.
  - Buyers/sellers are notified about order delivery/cancellation milestones.
  - Sellers are notified when their account is approved/rejected, suspended/reactivated or banned/unbanned.

### Payments, Orders and Reviews
- Checkout (`/checkout/[orderId]`) offers two payment options: **Cash on Delivery (COD)** saves `paymentMethod: "cod"` with `paymentStatus: "unpaid"` and places the order without Stripe; **Online Payment** keeps the hosted Stripe Checkout flow. COD orders are paid in cash when marked delivered.
- Order flow: `pending -> confirmed -> shipped -> delivered`, with `cancelled` and `refunded` as closed states.
- Checkout requires a mobile number: "Buy Now" asks for a shipping address and a valid mobile number (7-15 digits), and the backend requires `shippingPhone` when creating or updating shipping details and before starting payment. The mobile number is shown to the buyer and seller with the delivery address.
- Payment status tracked separately: `unpaid`, `paid`, `failed`, `refunded`.
- Stripe Checkout amount is derived server-side from the order; the frontend success page is never trusted alone.
- Stripe webhook (`/api/payments/webhook`) uses raw-body signature verification and works on a cold server start (DB middleware mounted on the route).
- After verified payment, the order stays `pending` while payment status becomes `paid` (timeline: "Payment verified. Awaiting seller confirmation."). The seller then confirms the paid order (`pending -> confirmed`), marks it shipped (`confirmed -> shipped`) and can mark it delivered (`shipped -> delivered`); the buyer can also mark shipped orders delivered. Each transition is written to the order timeline; unauthorized or out-of-order transitions are rejected by the backend.
- Verified transactions are stored in the `payments` collection; duplicate payments are prevented; cancelled, refunded or already-paid orders cannot be paid again; failed payments can be retried.
- Refunds: admin refund updates the order/payment ledger and attempts a real Stripe refund when a payment intent exists (seeded demo payments fall back to a local refund with a clear note).
- Reviews are allowed only by the buyer of a delivered order, once per order, with a 1-5 star rating and comment.

### AI Chatbot (Mandatory)
- Floating chat launcher mounted once in the root layout.
- **All AI calls are routed through the Express backend** (`POST /api/chat`, JWT-protected, 20 requests/minute per user). The Gemini API key exists only in `server/.env` as `GEMINI_API_KEY` and is never exposed to the browser.
- The Next.js `/api/chat` route is an authenticated same-origin proxy: it verifies the Better Auth session, mints a short-lived JWT via `/api/auth/token` and forwards only the last 12 messages (max 2000 chars each) to Express.
- Express builds the system instruction from `server/src/modules/chat/context.js` plus **live approved listing context** read from MongoDB at request time (suspended/banned sellers excluded). The assistant never invents listings, prices or policies, and replies in Bangla when the visitor writes in Bangla.
- Loading, error and "please log in" states are handled in the chat widget.

## Required Route Checklist

| Requirement | Route |
| --- | --- |
| Buyer order details | `/dashboard/user/orders/[id]` |
| Buyer reviews | `/dashboard/user/reviews` |
| Become a seller | `/dashboard/user/become-seller` |
| Seller create listing | `/dashboard/seller/listings/create` |
| Seller edit listing | `/dashboard/seller/listings/[id]/edit` |
| Seller sales | `/dashboard/seller/sales` |
| Admin listings | `/dashboard/admin/listings` |
| Admin categories / users / sellers / orders / transactions / reviews / analytics | `/dashboard/admin/{categories,users,sellers,orders,transactions,reviews,analytics}` |
| Payment history | `/dashboard/user/payments`, `/dashboard/seller/payments`, `/dashboard/admin/transactions` |
| Unauthorized / 404 / error | `/unauthorized`, `not-found.tsx`, `error.tsx` |

## Project Structure

```text
lenden/
├── client/                     # Next.js App Router application (nested git repo)
│   ├── app/
│   │   ├── (site)/             # Public pages + loading.tsx
│   │   ├── api/chat/           # Authenticated proxy to Express AI route
│   │   ├── api/auth/           # Better Auth handler + provider availability
│   │   ├── dashboard/          # Buyer, seller and admin dashboards
│   │   └── ...
│   ├── components/             # UI primitives, listings, dashboard, chatbot, notification bell
│   ├── lib/                    # Auth, API client, types, formatting
│   └── .env.example
└── server/                     # Express ES Modules API (root git repo)
    ├── server.js               # Entry point
    ├── src/
    │   ├── app.js              # Express app and route mounting
    │   ├── config/             # DB connection, idempotent initialization and seed
    │   ├── middleware/         # JWT/JWKS verification, RBAC, DB middleware
    │   └── modules/            # category, chat, listing, notification, order, payment, review, seller, stats, upload, user
    ├── scripts/seed.js         # Sample marketplace seed
    ├── eslint.config.js
    └── .env.example
```

## Getting Started

### Prerequisites
- Node.js 20+ (tested on Node 24)
- MongoDB database named `lenden` (local MongoDB or MongoDB Atlas)
- Credentials for full functionality: Better Auth secret/database URL, Stripe (secret key + webhook secret), ImgBB API key, Google Gemini API key, and optionally a Google OAuth app.

### 1. Server Setup

```bash
cd server
npm install
cp .env.example .env
# Edit .env with your real values
npm run dev
```

The API runs at `http://localhost:5000` by default. On startup it connects to MongoDB, idempotently initializes collections/indexes, seeds default categories and default accounts if missing.

To populate the marketplace with sample approved listings, featured products, delivered orders, payments and reviews:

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

### Stripe Webhook Setup (Optional for Local)
Forward Stripe events to the Express API and set `STRIPE_WEBHOOK_SECRET` in `server/.env`:

```bash
stripe listen --forward-to http://localhost:5000/api/payments/webhook
```

Checkout success is also verified server-side via `POST /api/payments/verify` when the buyer returns from Stripe.

### Scripts

**Server** (`server/`):
- `npm run dev` - start with nodemon
- `npm start` - start production server
- `npm run seed` - add sample marketplace listings, orders, payments and reviews (idempotent)
- `npm run lint` - ESLint (root `eslint.config.js`)

**Client** (`client/`):
- `npm run dev` - start Next.js dev server
- `npm run build` - production build
- `npm start` - start production server
- `npm run lint` - ESLint
- `npm run typecheck` - TypeScript check

## Environment Variables

Never commit `.env` files. See `client/.env.example` and `server/.env.example` for full templates. Only variable names are documented here; values stay in your local environment or deployment secret manager.

**Client (`client/.env`)**
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_DB_URL`
- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_BASE_URL`, `BACKEND_API_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (optional)
- Optional JWT override if not using the site URL: `JWT_ISSUER`, `JWT_AUDIENCE` (must match the server)

**Server (`server/.env`)**
- `PORT`, `NODE_ENV`, `CLIENT_URL`, `DB_NAME`, `MONGODB_URI`
- `JWT_ISSUER`, `JWT_AUDIENCE` (default to `CLIENT_URL` / `http://localhost:3000`)
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `BUYER_PASSWORD`, `SELLER_PASSWORD` (optional seed overrides)
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY`
- `PREMIUM_PRICE_BDT` (optional, default `500` BDT for 30 days of Seller Premium)
- `IMGBB_API_KEY`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.1-flash-lite`, automatic fallback to `gemini-3.5-flash-lite`) - backend only

## DEMO Test Accounts (development only)

Initialization seeds these dedicated DEMO test accounts only when missing (defaults are shown below; override hashed seed values via the server environment variables if needed). Passwords are stored only as scrypt hashes (never plaintext) in the `account` collection. In non-production builds the login page displays a clearly labeled "DEMO test accounts" panel with this email/password list and a one-click autofill option; production builds never render that panel or receive the credentials. Real users' credentials are never displayed. Replace or remove these DEMO accounts before any real deployment:

| Role | Email | Password |
| --- | --- | --- |
| DEMO Admin | `admin@lenden.com` | `Admin@123` |
| DEMO Buyer | `buyer@lenden.com` | `Buyer@123` |
| DEMO Seller (approved) | `seller@lenden.com` | `Seller@123` |

Change these credentials for any real deployment.

## API Overview

- `GET /api/health`, `GET /api/stats/public`, `GET /api/ai/context`
- `/api/categories` (public active list; admin CRUD on `/api/categories/all`, `/`, `/:id`)
- `/api/listings` (public browse/search/filter/sort/pagination, `featured`, `context`, detail; approved-seller CRUD; admin moderation)
- `/api/seller/listings`, `/api/seller/orders`, `/api/seller/payments`
- `/api/seller/subscription` (`GET` status/usage, `POST /checkout`, `POST /verify`)
- `/api/users/me`, `/api/users/me/stats`, `/api/users/wishlist`, `/api/users/wishlist/:listingId`
- `/api/orders` (buyer/seller/admin order flow)
- `/api/payments/checkout`, `/api/payments/verify`, `/api/payments/mine`, `/api/payments/webhook`
- `/api/reviews` (+ `/me`, `/seller/:sellerId`; admin moderation)
- `/api/seller-applications` (apply/status)
- `/api/notifications` (+ `/unread-count`, `/:id/read`, `/read-all`)
- `/api/chat` (JWT-protected Gemini proxy endpoint on Express)
- `/api/stats/admin`, `/api/stats/seller` (MongoDB aggregation)
- `/api/uploads/image` (JWT-protected ImgBB server-side upload; JPG/PNG/WEBP/GIF up to 5MB with magic-byte validation)
- `/api/admin/{users,listings,orders,payments,reviews,sellers}` (including seller suspend/reactivate and user ban/promote)

## Security Notes
- Role, ownership and approval checks are enforced server-side on every protected endpoint.
- Admin role can never be self-assigned during public registration.
- Banned users are blocked by JWT middleware immediately; suspended sellers lose seller access and their listings are hidden publicly.
- Stripe webhook uses raw-body signature verification and requires a live DB connection on cold start.
- Stripe refunds are attempted server-side; no card data is stored.
- AI and ImgBB keys stay server-side (`server/.env`) and are never sent to the browser; all AI calls are routed through Express with rate limiting.
- Image uploads require a valid JWT, enforce a 5MB limit, validate MIME type plus file signatures and return generic errors without exposing upstream details.
- Login credentials are posted only to Better Auth, passwords are never stored in localStorage/sessionStorage, passwords are stored as hashes in MongoDB, and the development-only test-account panel with one-click autofill is never rendered in production builds.
- Public listing queries never expose seller PII (phone, email, address) and exclude banned/suspended sellers.
- API errors return generic messages for unexpected 500 errors.

## Verification Performed
- Express ESLint clean; client ESLint and TypeScript clean; Next.js production build completed successfully.
- Login UI tested in the browser: inline validation (required email, email format), wrong-password alert + loading/disabled state, successful email/password login redirecting to `/`, password field masked, Google button rendered with the email form and the development-only test-account panel lists seeded test emails/passwords with one-click autofill.
- ImgBB upload tested end-to-end: unauthenticated request rejected (401), valid PNG uploaded through JWT-protected Express route to ImgBB and URL returned, fake image content and unsupported MIME rejected (400).
- Stripe Checkout verified with the configured test keys: cancelled orders are rejected, a hosted Checkout Session is created, an open session is reused on repeat checkout requests, and test sessions are expired during cleanup; Stripe webhook signature verification still requires `STRIPE_WEBHOOK_SECRET`.
- Production build (`npm run build`) verified: the login page renders Google OAuth plus email/password, no test-account panel is rendered, and no seeded test emails or passwords appear in production HTML or static JavaScript assets. Development mode shows the labeled test-account panel with one-click autofill.
- Automated API smoke tests verified: seeded auth and JWT issuance (issuer/audience + JWKS), RBAC denials, admin-only endpoints, seller apply/approve/reject flow, ban/unban and notifications, order creation + seller notification, notification read endpoints, admin user detail, admin listing condition filter and moderation guard, category duplicate-name guard, seller suspend/reactivate hiding and restoring listings, seller suspend notifications, admin monthly aggregation ordering, chatbot auth requirement, Next.js chat proxy -> Express JWT -> Gemini reply, and direct Express AI route.
- All buyer/seller/admin dashboard routes render with the correct session and redirect unauthenticated or wrong-role users.
- Real Google OAuth, Stripe checkout/webhooks/refunds, ImgBB uploads and live Gemini replies require the corresponding project credentials in `client/.env` and `server/.env`. Check `server/.env` for `IMGBB_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY` and `client/.env` for `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` before testing those integrations. Stripe webhooks cannot be fully tested until `STRIPE_WEBHOOK_SECRET` is set; Google OAuth requires the redirect URI `http://localhost:3000/api/auth/callback/google` to be registered in Google Cloud Console.
