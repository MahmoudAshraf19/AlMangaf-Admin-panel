
# AlMangaf / المنجف — Admin Dashboard Plan

A bilingual (EN/AR, RTL/LTR) production web admin dashboard for restaurant operations, built on **React + TanStack Start + TypeScript + Tailwind** with **Firebase (Auth, Firestore, Storage)** as the backend and the **Firebase Admin SDK** invoked from TanStack server functions for privileged actions.

## Scope (v1)
1. **Auth & RBAC** — Firebase email/password; roles: `admin`, `kitchenStaff`, `preparationStaff`; route guards by role + department.
2. **Core operations** — Orders, Order Items, Products, Categories, Customers, Departments.
3. **Order lifecycle** — `pending → in_kitchen → sent_to_preparation → in_preparation → ready → delivered → archived`, with `showOrderBeforeDeliveryHours` gating kitchen visibility.
4. **Invoices** — PDF generation (branded), direct print, WhatsApp share (wa.me deep link + uploaded PDF URL), download.
5. **Analytics & Reports** — KPI dashboard, charts (revenue, orders by status/department, top products), CSV/PDF export.
6. **Audit logs, notifications, archive history.**

## Design
- Palette: primary `#d4a373`, beige `#faedcd`, bg `#fefae0`, soft green `#e9edc9`, accent `#ccd5ae`. Used sparingly with strong neutral contrast.
- Typography: Inter (Latin) + IBM Plex Sans Arabic (Arabic), switched by document `dir`.
- Layout: fixed top app bar + collapsible sidebar (desktop), bottom nav (mobile/tablet portrait), cards & data tables, role-aware nav.
- Full RTL via `dir="rtl"`, mirrored spacing and icons. Live language toggle persisted per user.

## Routes (TanStack file-based)
```
/auth                       — sign-in
/_authenticated/            — gate (role + dept)
  dashboard                 — KPIs, today's orders, quick actions
  orders/                   — list (filters: status, dept, date, search), create, $orderId
  kitchen                   — kitchen KDS (only orders within showOrderBeforeDeliveryHours)
  preparation               — prep KDS (orders moved from kitchen)
  archive                   — archived orders, filters, export
  customers                 — list + detail (order history)
  products                  — CRUD with image upload (compressed)
  categories                — CRUD
  departments               — CRUD (admin)
  staff                     — users + roles (admin)
  reports                   — analytics + exports
  settings                  — appConfig editor, branding, orderFlow
  audit-logs                — admin only
/api/public/whatsapp-share/$orderId  — returns share URL
```

## Data flow & Firestore strategy
- **Source of truth:** Firestore. Client uses Firebase Web SDK directly for reads/listeners; mutations that need privilege (user creation, role changes, archive operations, denormalization, audit log writes) go through `createServerFn` handlers using **Admin SDK** with service-account credentials stored as secrets.
- **Read efficiency:**
  - Active KDS screens use `onSnapshot` with tight queries (`where status in [...] && showInKitchenAt <= now && isArchived == false`, `orderBy createdAt`, `limit 50`).
  - Non-active screens use one-shot `getDocs` with TanStack Query caching (`staleTime: 60s`).
  - Lists paginated with `startAfter` cursors (default page 25).
  - Categories/products/departments cached aggressively (5 min) — invalidated on mutation.
  - Customers cached by phone (debounced search 300ms).
- **Denormalization:** order items embed `productName/Ar`, `unitPrice`, `imageUrl`; archive docs embed `customerName`, `totalAmount`, `finalStatus` — no joins at read time.
- **Transactions:** order status changes run in a Firestore transaction that updates `orders/{id}`, appends to `orderEvents`, writes `auditLogs`, and (on terminal status) creates `archives/{id}` + updates visibility flags atomically.
- **Server timestamps** everywhere (`serverTimestamp()`).

## Order creation flow
1. Admin opens `/orders/new` → search/select customer (autocomplete by phone) or create new.
2. Pick products (grid by category, qty, item notes). Subtotal/discount/tax computed live.
3. Set order time, delivery time, paid amount, payment method.
4. Server fn `createOrder`: validates with Zod, computes `showInKitchenAt = deliveryTime - showOrderBeforeDeliveryHours`, assigns `serialNumber` via counter doc transaction, writes order + first `orderEvent` + audit log.
5. Success → detail page with quick actions: **Generate PDF**, **Print**, **Share WhatsApp**.

## PDF / Print / WhatsApp
- **PDF**: generated client-side with `pdf-lib` (bundled fonts incl. Arabic via `fontkit`) for branded A5/A4 invoice — logo, bilingual labels, items table, totals, payment status, QR with order id.
- **Storage**: PDF uploaded to Firebase Storage at `invoices/{orderId}.pdf`, URL stored in `orders.invoice.invoicePdfUrl`.
- **Print**: opens a print-ready route in a new window and triggers `window.print()` (CSS print stylesheet, no app chrome).
- **WhatsApp**: `https://wa.me/<phone>?text=<encoded summary + PDF url>`. Records `sharedToWhatsAppAt`.

## Kitchen / Preparation KDS
- Kitchen view query: `currentDepartment == 'kitchen' && isArchived == false && showInKitchenAt <= now()`, sorted by `deliveryTime` asc. Real-time.
- Prep view query: `currentDepartment == 'preparation' && status in ['sent_to_preparation','in_preparation','ready']`. Real-time.
- Each card: timer, items list (with Arabic names), customer, action button (Move to Prep / Mark Ready / Mark Delivered).
- Actions call server fn → transaction (status change + event + audit + visibility update + optional auto-archive based on `appConfig.orderFlow`).

## Analytics & Reports
- Aggregations computed via Firestore queries with date range (default last 30 days), cached client-side.
- Cards: revenue, orders count, avg ticket, pending payments, by department.
- Charts (Recharts): revenue trend, orders by status (stacked), top 10 products.
- Exports: CSV (papaparse) and PDF (pdf-lib) for any filtered range.

## i18n
- `react-i18next` with `en` and `ar` JSON resources, `LanguageDetector` (localStorage).
- Toggle in top bar updates `<html dir>` and persists. All date/number formatting via `Intl` with locale.

## Security
- Firestore security rules enforce: signed-in users only; admins can write everything; kitchen/prep staff can only update orders in their department to allowed next status; users can read their own profile.
- Admin SDK service account stored as secrets (`FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PROJECT_ID`). Web SDK config (apiKey etc.) is public and lives in code.
- Server fns validate inputs (Zod), check caller's Firebase ID token + role before privileged work.
- Audit logs written on every privileged mutation.

## UX details
- Loading skeletons per screen, empty states with CTAs, inline validation, optimistic updates on simple flips, toast notifications (sonner).
- Debounced search, sticky filters, keyboard shortcuts on order create.
- Image upload: client-side `browser-image-compression` (max 1280px, 0.8 quality) → Storage → URL.
- Error boundary + per-route `errorComponent` with retry.

## Technical layout
```
src/
  routes/                  TanStack routes (above)
  components/              ui/ (shadcn), orders/, products/, kitchen/, layout/
  features/                orders, products, categories, customers, reports, ...
  lib/
    firebase.ts            client SDK
    firebase.server.ts     admin SDK init (server-only)
    queries/*.ts           queryOptions + listener hooks
    *.functions.ts         createServerFn handlers
    pdf/invoice.ts         pdf-lib invoice renderer
    i18n.ts                react-i18next setup
  styles.css               Tailwind v4 tokens with the warm palette
firestore.rules            security rules (delivered as a file you deploy)
```

## Phased delivery
1. **Foundation** — Firebase init, secrets, i18n + RTL, theme/tokens, layout shell, auth + route guards, users seed.
2. **Catalog** — Categories, Products (with image compression), Departments, Settings/appConfig editor.
3. **Orders core** — Customers, Create/Edit order, Order detail, list with filters + pagination, lifecycle transitions via server fn + transactions.
4. **KDS** — Kitchen & Preparation screens with real-time listeners and gated visibility.
5. **Invoices** — PDF (bilingual), print route, WhatsApp share, Storage upload.
6. **Archive + Audit logs + Notifications.**
7. **Analytics & Reports** — dashboards, charts, exports.
8. **Polish** — empty/loading/error states, accessibility pass, RTL pass, perf pass.

## What I need from you to start building
- Confirm the plan.
- I will then request these secrets via the secure secrets tool (do not paste in chat):
  `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (the **rotated** service account).
- The Firebase Web SDK config you pasted is public and will be checked into the repo.
- A logo asset (PNG/SVG) for the invoice & app bar — or I'll generate a placeholder wordmark for now.
