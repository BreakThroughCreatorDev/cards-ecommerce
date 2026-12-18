# cards-ecommerce

A custom-printing e-commerce site with an admin portal, built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **PostgreSQL** (Drizzle ORM), **Zustand**, **React Hook Form** and **Zod**.

The catalog structure (8 categories, all subcategories, product page requirements, order flow and info pages) follows `Page structure.pdf`. The UI follows the "Template 1 — Classic Marketplace" design.

> **Scope:** Admin-side order management is intentionally **not** implemented in this phase. Checkout still records orders, so customers get a confirmation and the order schema is ready for a future order-management module.

---

> **Hosting:** see [DEPLOY.md](DEPLOY.md) to put the shop, admin portal and admin backend online on Vercel with a free PostgreSQL database (Neon).

## Quick start

Requirements: Node.js 20+ and PostgreSQL 15+ (local, or hosted such as Neon or Supabase).

```bash
npm install
cp .env.example .env.local     # then edit the values
npm run db:migrate             # creates the database tables
npm run seed                   # catalog, pricing, content pages, first admin user
npm run dev                    # storefront    → http://localhost:3000
npm run dev:api                # admin backend → http://localhost:4000/api   (second terminal)
npm run dev:admin              # admin portal  → http://localhost:5173/admin (third terminal)
```

- Storefront: `http://localhost:3000`
- Admin portal: `http://localhost:5173/admin`. The admin UI (`admin/frontend/`) gets all its data from the NestJS backend (`admin/backend/`), so start both: `npm run dev:api` and `npm run dev:admin` (see *Architecture*). Visiting `/admin` on the shop redirects there. Sign in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env.local`, then **change the password** under *Settings → Admin profile*.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Storefront development server (port 3000) |
| `npm run dev:api` | NestJS admin backend, restarts on changes (port 4000) |
| `npm run start:api` | NestJS admin backend without file watching |
| `npm run dev:admin` | Admin portal UI development server (port 5173) |
| `npm run build` / `npm start` | Storefront production build / server |
| `npm run build:admin` / `npm run start:admin` | Admin portal production build / server |
| `npm run seed` | Seeds empty tables only, so it's safe to re-run |
| `npm run seed -- --reset` | Wipes and re-seeds catalog and content. Keeps customers, orders, enquiries and uploads |
| `npm test` | Pricing-engine tests |
| `npm run typecheck` | TypeScript check (storefront, admin UI and backend) |
| `npm run build:api` | Compile the NestJS backend to `admin/backend/dist` (used by Vercel) |
| `npm run db:migrate` | Create or update the database tables (applies the SQL migrations in `drizzle/`) |
| `npm run db:generate` | After editing `src/db/schema.ts`: write a new migration to `drizzle/` |
| `npm run db:from-mongo` | One-time copy of the old MongoDB data (`MONGODB_URI`) into PostgreSQL. See DEPLOY.md |
| `npm run seed:images` / `seed:banners` / `seed:featured` | Attach the bundled photos to products, categories, banners and the Featured strip (only fills empty ones) |

> Don't run `npm run build` while `npm run dev` is running: both use `.next/` and the dev server will break ("Cannot find module"). Stop the dev server first. The admin UI builds into `admin/frontend/.next/`, separately.

### Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (add `?sslmode=require` for most hosted databases) |
| `AUTH_SECRET` | 32+ random characters used to sign admin sessions |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account, created by `npm run seed` |
| `UPLOAD_DIR` | Folder for uploads when `FILE_STORAGE=disk` (by default files are stored in the database) |
| `MAX_UPLOAD_MB` | Upload size limit (default 20) |
| `NEXT_PUBLIC_SITE_URL` | Public URL, used for payment redirects |
| `STRIPE_SECRET_KEY` | Optional. Card payments appear at checkout only when this is set **and** enabled in admin |

---

## Seeded sample data: replace before launch

The seed fills the database so the site works straight away. All of it is editable in the admin portal:

- **Company & contact details** (name, address, phone, email, bank details) are placeholders. Edit them in *Website Content → Contact & company* and *Settings → Payment & shipping*.
- **Prices** are illustrative starting points. Edit them in *Pricing*.
- **Testimonials**, **About / Privacy / Terms** copy, and **FAQs** are drafts. The PDF didn't include this content, so it needs review (Terms and Privacy especially should be checked by someone qualified).
- **Product images:** none are seeded. Products show a branded category-icon tile until you upload mockups or photos in *Products → Images*.

---

## Features

### Storefront
- **Homepage:** header with search, cart and Upload Design button; category mega-menu; hero banner carousel; **Quick Order** instant-price panel; promo card; Shop by Category; promotions; Featured Products; How It Works; testimonials; Upload/Request-design CTA; footer.
- **Catalog:** category and subcategory pages at the PDF URLs (`/stationery-printing`, `/corporate-gifts/photo-products/photo-books/...`), all-products/search page, filters (price, featured, in stock), sorting and pagination.
- **Product page:** gallery, live **price calculator**, size/material/finish/product-specific options (apparel size, colour, DTF/Screen/Embroidery), quantity presets and volume-discount hints, **design upload** (PDF/PNG/JPG/JPEG), request-a-design (with fee), send-later, *Design Online* placeholder, delivery time, description, specifications and FAQs.
- **Cart:** persisted in the browser. Edit options (re-opens the configurator), change quantity, remove items, see uploaded designs. Subtotal, delivery, VAT and total are **re-priced on the server**.
- **Checkout:** contact details, delivery address, standard/express delivery, payment method (COD, bank transfer, Stripe card when configured), then an order confirmation page.
- **Pages:** About, Contact, Bulk Order / Custom Quote (with attachments), Design Services (with request form), FAQ, Privacy Policy, Terms & Conditions, Upload Design.

### Admin portal (`/admin`)
- **Dashboard:** product, category, customer, design and enquiry counts; 14-day traffic chart; top pages; recent activity.
- **Categories:** tree view; add, edit and delete categories and subcategories (any depth); images, icons, colours, descriptions, menu visibility. Cycle and delete protection.
- **Products:** add, edit and delete; multiple images; description, specifications, FAQs, tags; category assignment; option builder; featured, active and in-stock toggles.
- **Pricing:** per-product base price, minimum quantity, quantity presets, quantity-discount tiers, size/material/finish/apparel option charges (percent, per piece or flat), setup fee, design fee, sale discount, live price preview, and **bulk adjustments** by category.
- **Designs:** browse customer uploads, preview images and PDFs, download, set review status, add internal notes.
- **Bulk enquiries:** filter by type and status, view requirements and attachments, set status, quoted amount and notes.
- **Website content:** banners, featured products, promotions, testimonials, FAQs, content pages (Markdown with preview), homepage sections, and contact & company info.
- **Customers:** customer list (customers are created at checkout).
- **Settings:** admin profile and password; website settings (name, logo, announcement, links, SEO); payment, shipping and tax configuration.

---

## Architecture

The project holds three apps that share one set of dependencies, one `.env.local` and one `uploads/` folder:

| Folder | App | Port | Talks to |
| --- | --- | --- | --- |
| `src/` | Storefront (Next.js) | 3000 | PostgreSQL directly |
| `admin/backend/` | Admin backend (NestJS) | 4000 | PostgreSQL |
| `admin/frontend/` | Admin portal UI (Next.js) | 5173 | the NestJS backend only |

```
admin/                        EVERYTHING FOR THE ADMIN PORTAL
├── backend/                  NestJS API (port 4000, npm run dev:api)
│   ├── run.cjs               starts Nest from TypeScript (ts-node + "@/…" paths into ../../src)
│   └── src/
│       ├── main.ts           bootstrap: /api prefix, cookies, CSRF check, error filter
│       ├── config.ts         loads the root .env.local, port, allowed origins
│       ├── common/http.ts    AdminGuard (session cookie), error filter, Zod parsing, rate limit
│       └── modules/          auth (login/logout/me/profile), dashboard + customers,
│                             catalog (products, categories, pricing), content (banners…,
│                             featured strip, pages, settings), files (designs, enquiries,
│                             uploads, /api/files)
└── frontend/                 Admin UI, Next.js (port 5173, npm run dev:admin)
    ├── next.config.ts        forwards /api/admin/* and /api/files/* to the backend
    ├── src/app/admin/        /admin/login + (panel)/ admin pages (data from the backend)
    ├── src/components/admin/ admin screens
    ├── src/lib/              backend (server-side fetch with the session cookie),
    │                         adminClient (browser fetch), storeUrl (links to the shop)
    └── src/middleware.ts     sends visitors without a session cookie to the login page
src/                      STOREFRONT APP (port 3000) + code shared with the admin
├── app/
│   ├── (store)/          storefront routes (shared header/footer layout)
│   ├── api/              public REST route handlers
│   ├── theme.css         brand theme, also used by the admin app
├── components/           home, catalog, product, cart, forms, layout, ui
├── db/schema.ts          PostgreSQL tables (Drizzle ORM); migrations are in drizzle/
├── core/                 business logic shared by the storefront and the NestJS backend (catalogue,
│                         settings, stats, featured strip): no Next.js imports
├── services/             storefront wrappers around core/ (adds per-request caching), plus checkout, payments, content
├── store/                Zustand cart store
├── hooks/                client hooks (settings, uploads, cart quote)
├── lib/                  db, auth, validation (Zod), pricing engine, uploads, rate limit, API helpers
├── types/                shared TypeScript types
└── utils/                formatting helpers
scripts/                  seed, migrations, MongoDB import + pricing tests
public/                   bundled photos and logo (the admin app serves them too)
uploads/                  files uploaded in either app
```

Shared code lives once in `src/`: the NestJS backend imports the database schema, Zod validation, pricing engine and `src/core/` logic from there (via the `@/…` path), so the storefront and the admin backend always agree. The admin UI only imports shared UI pieces and types; in the admin UI, `@/…` resolves to `admin/frontend/src` first, then `src/`. Set `ADMIN_API_URL` if the backend runs elsewhere. Set `NEXT_PUBLIC_SITE_URL` (the shop) and `NEXT_PUBLIC_ADMIN_URL` (the admin) so links between the two apps work when they run on different domains.

Key design decisions:
- **One pricing engine** (`src/lib/pricing.ts`) runs in the browser for the live calculator and on the server at quote/checkout. The server **never trusts client prices**: products, option choices, minimum quantities and design files are re-validated against the database.
- **Database-driven:** categories, products, pricing, banners, promotions, testimonials, FAQs, pages, contact details, shipping, tax and payment settings all live in PostgreSQL.
- **Categories form a tree**, and each product stores its `categoryPath`, so a product appears on every ancestor category page.
- **Payments** go through a `PaymentProvider` interface (`src/services/payments.ts`), so new gateways plug in without touching checkout.

### Security
- Admin auth uses a signed JWT (HS256, `jose`) in an `httpOnly`, `SameSite=Lax` cookie. Every admin page and API is guarded in middleware **and** again server-side (`requireAdmin`).
- Passwords are hashed with bcrypt (cost 12). Failed logins lock the account for 15 minutes after 5 attempts, and logins are rate-limited.
- Mutating API calls from other origins are rejected (CSRF defence).
- Every input is validated with Zod on the server; links in admin content must be relative or `http(s)`.
- Uploads are type-checked by **file signature** (not the browser's MIME type), size-limited, stored outside `public/` under random names, and served with `nosniff`.
- Order confirmation pages need a secret per-order token.
- Public forms are rate-limited and use a honeypot field.

---

## Notes and next steps
- **Order management** (status workflow, fulfilment, invoices, customer notifications) is the planned next phase. The `Order` model already stores items, totals, payment status and linked designs.
- **Email notifications** aren't wired up yet: confirmations and enquiry alerts need an email provider.
- **Stripe:** checkout creates a hosted Checkout Session. A webhook that marks orders paid belongs to the order-management phase.
- **Multiple servers:** the rate limiter is in-memory and uploads go to local disk. For more than one server, switch to Redis and to S3 or another object store by replacing `saveFile`/`readStoredFile` in `src/lib/uploads.ts`.
