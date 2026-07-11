# Task Breakdown: Buyer History & Identity (Sprint 4)

## Overview
Total Task Groups: 5
Total Top-Level Tasks: 26

## Task List

---

### Data Layer

#### Task Group 1: Types & Data Functions
**Dependencies:** None

- [x] 1.0 Complete the data layer
  - [x] 1.1 Write 2-4 focused tests for data functions
    - Test `getBuyerOrdersData` returns orders filtered by both `userId` AND `storeId`
    - Test `getBuyerOrdersData` returns total count alongside the page slice
    - Test `getStorefrontOrderTrackingData` now returns `userId` and `customerEmail` fields
    - Limit to these 3 tests maximum — skip edge cases
  - [x] 1.2 Add `userId` and `customerEmail` fields to `OrderTrackingData` type
    - File: `features/storefront/types/tracking.types.ts`
    - Add `userId: string | null` and `customerEmail: string | null` to the `OrderTrackingData` type
  - [x] 1.3 Extend `getStorefrontOrderTrackingData` to select and return the two new fields
    - File: `features/storefront/orders/data/get-storefront-order-tracking.data.ts`
    - Add `userId: true` and `customerEmail: true` to the Prisma `findUnique` select
    - Map `order.userId ?? null` and `order.customerEmail ?? null` into the returned object
  - [x] 1.4 Add `BuyerOrder` and `BuyerOrdersResult` types
    - File: `features/storefront/types/` — create `buyer-orders.types.ts`
    - `BuyerOrder`: `{ id, saleNumber, createdAt, total, currency, lifecycleStatus, branch: { phone, name } }`
    - `BuyerOrdersResult`: `{ orders: BuyerOrder[]; total: number }`
  - [x] 1.5 Create `getBuyerOrdersData`
    - File: `features/storefront/orders/data/get-buyer-orders.data.ts`
    - Prisma query: `where: { userId, storeId }`, `orderBy: { createdAt: 'desc' }`, offset pagination
    - Select: `id, saleNumber, createdAt, total, currency, lifecycleStatus`; include `branch { phone, name }`
    - Use `STOREFRONT_PAGE_SIZE = 20` for the `take` value (import from storefront constants)
    - Return `{ orders, total }` where `total` is from a separate `prisma.order.count` with the same `where`
    - Accepts `userId: string`, `storeId: string`, `page: number` (1-indexed; skip = (page - 1) * PAGE_SIZE)
  - [x] 1.6 Ensure data layer tests pass
    - Run ONLY the 3 tests written in 1.1
    - Verify the Prisma query shape is correct and fields map as expected

**Acceptance Criteria:**
- `OrderTrackingData` type includes `userId` and `customerEmail`
- `getBuyerOrdersData` filters by both `userId` and `storeId` and returns paginated results with total count
- The 3 tests from 1.1 pass

---

### Action Layer & Email

#### Task Group 2: Server Actions and Claim Confirmation Email
**Dependencies:** Task Group 1

- [x] 2.0 Complete the action layer and email template
  - [x] 2.1 Write 2-4 focused tests for server actions
    - Test `getBuyerOrdersAction` calls the data function with the correct `userId`, `storeId`, and `page`
    - Test `claimAnonymousOrdersAction` requires an authenticated user (returns error when unauthenticated)
    - Test `claimAnonymousOrdersAction` updates matching anonymous orders to the current `userId`
    - Limit to these 3 tests — skip email delivery and redirect behavior
  - [x] 2.2 Create `getBuyerOrdersAction`
    - File: `features/storefront/orders/actions/get-buyer-orders.action.ts`
    - Wrap with `actionWrapper` (import from `@/features/core`)
    - Validate input with a Yup schema: `userId: string required`, `storeId: string required`, `page: number default 1`
    - Call `getBuyerOrdersData(userId, storeId, page)` and return `{ payload: result }`
    - No cache revalidation needed (read-only action)
    - Export from `features/storefront/orders/actions/index.ts`
  - [x] 2.3 Create `claimAnonymousOrdersAction`
    - File: `features/auth/actions/claim-anonymous-orders.action.ts`
    - Wrap with `actionWrapper`; call `requireAuth` at the top to ensure session exists
    - Resolve `dbUser` via `getUserBySupabaseId(authUser.id)` — throw if not found
    - Run `prisma.order.updateMany({ where: { userId: null, customerEmail: authUser.email }, data: { userId: dbUser.id } })`
    - Fire-and-forget: call `sendEmail` with new `OrdersClaimedEmail` template (do NOT await in a way that blocks the redirect)
    - Redirect to dashboard after successful claim (use `redirect` from `next/navigation`)
    - Export from `features/auth/actions/index.ts`
  - [x] 2.4 Create `OrdersClaimedEmail.tsx`
    - File: `features/global/components/email-templates/OrdersClaimedEmail.tsx`
    - Props: `{ email: string; orderCount: number }` — define prop types inline in this file only (email template, not a UI component)
    - Copy the HTML skeleton from `WelcomeEmail.tsx` exactly: `BRAND_COLOR`, `LANZATE_URL` constants, dark-themed container, header section, body section, `<Hr />`, footer
    - Body text: confirm how many orders were linked to the account, e.g. "Vinculamos {orderCount} pedidos anteriores a tu cuenta {email}"
    - Export from `features/global/components/email-templates/index.ts`
  - [x] 2.5 Ensure action layer tests pass
    - Run ONLY the 3 tests written in 2.1
    - Verify `actionWrapper` wraps correctly and `requireAuth` blocks unauthenticated calls

**Acceptance Criteria:**
- `getBuyerOrdersAction` returns paginated orders via `actionWrapper`
- `claimAnonymousOrdersAction` atomically claims all matching anonymous orders and triggers confirmation email
- `OrdersClaimedEmail` renders with order count and email address
- The 3 tests from 2.1 pass

---

### Storefront UI Components

#### Task Group 3: Order Card, Container, List, and Post-Checkout Banner
**Dependencies:** Task Group 1, Task Group 2

- [x] 3.0 Complete storefront UI components
  - [x] 3.1 Write 2-4 focused tests for UI components
    - Test `StorefrontOrderCard` renders `saleNumber` padded to 4 digits, formatted date, total, and status badge
    - Test `StorefrontOrderCard` shows the WhatsApp anchor only when `branchPhone` is present
    - Test `PostCheckoutBanner` does not render when `localStorage` key for the `orderId` is set (dismissed state)
    - Limit to these 3 tests — skip load-more interaction and error state rendering
  - [x] 3.2 Add prop types for new components
    - File: `features/storefront/types/buyer-orders.types.ts` (extend file from Task 1.4)
    - Add `StorefrontOrderCardProps`: `{ order: BuyerOrder; subdomain: string }`
    - Add `BuyerOrdersListProps`: `{ initialOrders: BuyerOrder[]; total: number; userId: string; storeId: string; subdomain: string }`
    - Add `BuyerOrdersContainerProps`: `{ storeId: string; subdomain: string; userId: string }`
    - Add `PostCheckoutBannerProps`: `{ orderId: string; customerEmail: string }`
  - [x] 3.3 Create `StorefrontOrderCard`
    - File: `features/storefront/components/storefront-order-card.tsx`
    - Import props from `features/storefront/types/buyer-orders.types.ts`
    - Use shadcn `Card`, `CardContent`, `Badge`, `Button` from `@/features/shadcn/ui/`
    - Display: `saleNumber.toString().padStart(4, '0')`, formatted `createdAt` date, `total` formatted with currency, `lifecycleStatus` in a `Badge`
    - "Ver pedido" link: use `Link` from `@/i18n/navigation` pointing to `/s/${subdomain}/orders/${order.id}`
    - WhatsApp button: replicate the `whatsappUrl` construction from `order-tracking-client.tsx` (strip non-digits from phone, `padStart(4,'0')` for order number, `encodeURIComponent` for message body); render with green border `<a>` anchor only when `order.branch.phone` is present; message includes order number and total
    - This is a server component (no interactivity needed)
  - [x] 3.4 Create `BuyerOrdersList` (client component)
    - File: `features/storefront/components/buyer-orders-list.tsx`
    - Mark `"use client"` at top; import props from `features/storefront/types/buyer-orders.types.ts`
    - Local state: `orders` (starts with `initialOrders`), `page` (starts at 1)
    - Use `useTransition` for "Cargar más" button — on click, call `getBuyerOrdersAction(userId, storeId, page + 1)` and append results to `orders`
    - Show "Cargar más" button only when `orders.length < total`
    - Render a `StorefrontOrderCard` for each order, passing `subdomain`
  - [x] 3.5 Create `BuyerOrdersContainer` (server component)
    - File: `features/storefront/components/buyer-orders-container.tsx`
    - Import props from `features/storefront/types/buyer-orders.types.ts`
    - Call `getBuyerOrdersAction(userId, storeId, 1)` directly (server component, no action wrapper needed for reading — the action itself handles errors)
    - Handle three states: error state (show error message), empty state (show "No tenés pedidos en esta tienda" message), list state (render `BuyerOrdersList`)
    - Adapt the three-state pattern from `backup/features/orders/components/my-orders-container.tsx` — replace old action and auth logic
  - [x] 3.6 Create `PostCheckoutBanner` (client component)
    - File: `features/storefront/components/post-checkout-banner.tsx`
    - Mark `"use client"`; import props from `features/storefront/types/buyer-orders.types.ts`
    - On mount (no `useEffect` — use an initializer with `useState(() => ...)` or check in render): read `localStorage.getItem('lanzate_banner_dismissed_' + orderId)`; if truthy, return `null`
    - Local `dismissed` state: defaults to `false`; set to `true` on X button click alongside `localStorage.setItem('lanzate_banner_dismissed_' + orderId, '1')`
    - When not dismissed: render banner with dismiss X button and CTA `<a>` or `Button` linking to `/signup?email=${encodeURIComponent(customerEmail)}`
    - Use shadcn `Button` for the CTA; apply a subtle container style consistent with the storefront theme
  - [x] 3.7 Integrate `PostCheckoutBanner` into `OrderTrackingClient`
    - File: `features/storefront/components/order-tracking-client.tsx`
    - Import `PostCheckoutBanner` from `./post-checkout-banner`
    - Render `<PostCheckoutBanner orderId={data.orderId} customerEmail={data.customerEmail} />` when `data.userId === null && data.customerEmail !== null`
    - The `data` object now includes `userId` and `customerEmail` from the extended `OrderTrackingData` type (Task 1.2)
  - [x] 3.8 Ensure UI component tests pass
    - Run ONLY the 3 tests written in 3.1
    - Verify card renders correctly and banner dismiss logic works

**Acceptance Criteria:**
- `StorefrontOrderCard` renders all required fields and WhatsApp button conditionally
- `BuyerOrdersList` appends orders on "Cargar más" without remounting the list
- `BuyerOrdersContainer` handles empty, error, and list states correctly
- `PostCheckoutBanner` respects `localStorage` dismiss state keyed to `orderId`
- `PostCheckoutBanner` renders inside the tracking page only for anonymous orders
- The 3 tests from 3.1 pass

---

### Pages, Auth Flow & Header

#### Task Group 4: Pages, Auth Callback Extension, Storefront Header, and Signup Pre-fill
**Dependencies:** Task Groups 1, 2, 3

- [x] 4.0 Complete pages, auth flow, and header
  - [x] 4.1 Write 2-4 focused tests
    - Test `my-orders` page redirects to `/login?redirect=...` when no session is present
    - Test claim page (`/my-orders/claim`) renders the order count from the `count` query param and a single CTA button
    - Test the signup page passes `defaultEmail` to `SignupForm` when a valid `email` query param is present
    - Test the signup page does NOT pass `defaultEmail` when the `email` param is not a valid email format
    - Limit to these 4 tests
  - [x] 4.2 Create `app/[locale]/s/[subdomain]/my-orders/page.tsx`
    - Server component; no `"use client"` directive
    - Server-side auth check: `createClient()` from `@/lib/supabase/server`; call `supabase.auth.getUser()`
    - If no user: `redirect('/login?redirect=/s/${subdomain}/my-orders')` using `redirect` from `next/navigation`
    - Resolve `dbUser` via `getUserBySupabaseId(user.id)` to get the internal user ID
    - Resolve `storeId` from the subdomain (query the DB or use existing storefront context pattern)
    - Render `<BuyerOrdersContainer userId={dbUser.id} storeId={store.id} subdomain={params.subdomain} />`
    - Page inherits the existing storefront shell layout (header, footer, theme CSS variables) from `app/[locale]/s/[subdomain]/layout.tsx`
  - [x] 4.3 Create `app/[locale]/my-orders/claim/page.tsx`
    - Server component (no storefront layout — uses the public/locale layout)
    - Server-side session check: same `createClient` + `getUser` pattern; if no user, redirect to login
    - Read `searchParams.count` and display the count: "Tenés {count} pedidos anteriores con este email"
    - Render a single CTA button "Vincular mis pedidos" — this must be a client component (needs `useTransition` + action call)
    - Create a small `ClaimOrdersButton` client component inline or as a sibling file; wrap `claimAnonymousOrdersAction` call in `useTransition`
  - [x] 4.4 Extend `app/auth/callback/route.ts` to detect and redirect for claimable orders
    - After `dbUser` is resolved (created or found), add a raw Prisma count: `prisma.order.count({ where: { userId: null, customerEmail: user.email } })`
    - If `claimableCount > 0`: redirect to `/${locale}/my-orders/claim?count=${claimableCount}` instead of the accept-terms/dashboard redirect
    - If `claimableCount === 0`: continue with the existing `needsTerms` redirect logic unchanged
    - Import `prisma` from `@/lib/prisma` (already available in the route handler context)
    - This uses a direct Prisma call — NOT through the action layer (route handler, not a server action)
  - [x] 4.5 Extend `StorefrontHeader` with account icon
    - File: `features/storefront/components/storefront-header.tsx`
    - At the top of the existing async server function, call `createClient()` from `@/lib/supabase/server` and `supabase.auth.getUser()`; destructure `user` (may be null)
    - Authenticated state: render a circular avatar `div` showing `user.email[0].toUpperCase()` with classes `bg-sf-primary text-white` (same color as the store initial avatar); wrap in a `Link` from `@/i18n/navigation` pointing to `/s/${store.subdomain}/my-orders`
    - Unauthenticated state: render `UserRound` from `lucide-react` as a ghost `Button` (shadcn) or `Link` pointing to `/login?redirect=/s/${store.subdomain}/my-orders`
    - Place the account icon immediately to the LEFT of the existing `CartHeaderButton`; both remain at the right edge of the header
    - `store.subdomain` is already available from existing `StorefrontHeaderProps`
  - [x] 4.6 Extend signup page to accept and sanitize `email` query param
    - File: `app/[locale]/(public)/signup/page.tsx`
    - Read `searchParams.email` on the server (page is a server component)
    - Validate it is a proper email format using a simple regex or `yup.string().email().isValidSync(...)` — never pass raw unvalidated URL params to a form
    - Pass as `defaultEmail?: string` prop to `<SignupForm />` only when validation passes; pass `undefined` otherwise
  - [x] 4.7 Extend `SignupForm` to accept and use `defaultEmail`
    - File: `features/auth/components/SignupForm.tsx`
    - Read the existing `SignupForm` before modifying to understand current `defaultValues` shape
    - Add `defaultEmail?: string` to the `SignupFormProps` type (in `features/auth/types/`)
    - Pass `defaultValues: { email: defaultEmail ?? '' }` (or merge with existing `defaultValues`) to the `Form` component / `useForm`
    - No other changes to form behavior or validation logic
  - [x] 4.8 Ensure page and auth flow tests pass
    - Run ONLY the 4 tests written in 4.1
    - Verify the auth redirect chain works: unauthenticated user on my-orders → login → callback → claim page (if applicable) → dashboard

**Acceptance Criteria:**
- `my-orders` page is only accessible to authenticated buyers and shows their store-scoped order history
- Claim page renders the summary count and single CTA; CTA calls `claimAnonymousOrdersAction`
- Auth callback redirects to claim page when claimable orders exist, otherwise proceeds as before
- Storefront header shows avatar linking to my-orders for authenticated users, person icon for guests
- Signup page pre-fills the email field from the `?email=` param only when the value is a valid email
- The 4 tests from 4.1 pass

---

### Testing

#### Task Group 5: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–4

- [x] 5.0 Review existing tests and fill critical gaps only
  - [x] 5.1 Review all tests written during Task Groups 1–4
    - Review the 3 tests from Task Group 1 (data layer)
    - Review the 3 tests from Task Group 2 (action layer)
    - Review the 3 tests from Task Group 3 (UI components)
    - Review the 4 tests from Task Group 4 (pages and auth flow)
    - Total baseline: approximately 13 tests
  - [x] 5.2 Analyze test coverage gaps for this feature only
    - Identify the end-to-end anonymous claim flow: anonymous checkout → account creation → email verification → callback redirect → claim page → CTA → orders linked → confirmation email sent
    - Identify the post-checkout banner lifecycle: anonymous order tracking page → banner shown → dismiss persists on refresh
    - Do NOT assess coverage for unrelated parts of the application
  - [x] 5.3 Write up to 10 additional strategic tests to fill identified gaps
    - Add an integration test for the full claim flow: after `claimAnonymousOrdersAction`, verify `order.userId` is updated and email send is triggered
    - Add a test for `getBuyerOrdersAction` pagination: page 2 returns the correct offset slice
    - Add a test for `StorefrontOrderCard` "Ver pedido" link href construction
    - Add a test for `BuyerOrdersContainer` empty state rendering
    - Skip edge cases, i18n, and accessibility tests
    - Maximum 10 additional tests total — only what is truly critical
  - [x] 5.4 Run feature-specific tests only
    - Run ONLY tests related to this spec (tests from Groups 1–4 plus the new tests from 5.3)
    - Expected total: approximately 17-23 tests
    - Do NOT run the entire application test suite
    - Verify all critical workflows for this feature pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 17-23 tests total)
- The anonymous-to-account claim end-to-end flow has integration coverage
- No more than 10 additional tests added in the gap-fill step
- Testing is scoped exclusively to this spec's deliverables

---

## Execution Order

Recommended implementation sequence:
1. Data Layer (Task Group 1) — no dependencies; unblocks everything else
2. Action Layer & Email (Task Group 2) — depends on data layer; provides `getBuyerOrdersAction` and `claimAnonymousOrdersAction`
3. Storefront UI Components (Task Group 3) — depends on types from Group 1 and action from Group 2
4. Pages, Auth Flow & Header (Task Group 4) — depends on components from Group 3 and actions from Group 2
5. Test Review & Gap Analysis (Task Group 5) — final pass after all implementation is complete

## Key File Paths

| Deliverable | File Path |
|---|---|
| `BuyerOrder` type | `features/storefront/types/buyer-orders.types.ts` |
| `getBuyerOrdersData` | `features/storefront/orders/data/get-buyer-orders.data.ts` |
| Extended tracking data | `features/storefront/orders/data/get-storefront-order-tracking.data.ts` |
| Extended `OrderTrackingData` type | `features/storefront/types/tracking.types.ts` |
| `getBuyerOrdersAction` | `features/storefront/orders/actions/get-buyer-orders.action.ts` |
| `claimAnonymousOrdersAction` | `features/auth/actions/claim-anonymous-orders.action.ts` |
| `OrdersClaimedEmail` | `features/global/components/email-templates/OrdersClaimedEmail.tsx` |
| `StorefrontOrderCard` | `features/storefront/components/storefront-order-card.tsx` |
| `BuyerOrdersList` | `features/storefront/components/buyer-orders-list.tsx` |
| `BuyerOrdersContainer` | `features/storefront/components/buyer-orders-container.tsx` |
| `PostCheckoutBanner` | `features/storefront/components/post-checkout-banner.tsx` |
| my-orders page | `app/[locale]/s/[subdomain]/my-orders/page.tsx` |
| Claim page | `app/[locale]/my-orders/claim/page.tsx` |
| Auth callback (extend) | `app/auth/callback/route.ts` |
| Storefront header (extend) | `features/storefront/components/storefront-header.tsx` |
| Signup page (extend) | `app/[locale]/(public)/signup/page.tsx` |
| `SignupForm` (extend) | `features/auth/components/SignupForm.tsx` |
