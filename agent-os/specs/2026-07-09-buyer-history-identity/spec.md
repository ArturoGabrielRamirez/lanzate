# Specification: Buyer History & Identity (Sprint 4)

## Goal

Add buyer-facing order history, a cross-store anonymous order claim flow triggered on email verification, a dismissible post-checkout banner encouraging account creation, and a storefront header account icon — with no new auth pages.

## User Stories

- As a logged-in buyer, I want to see my orders for a store at `/s/[subdomain]/my-orders` so that I can track and revisit my past purchases.
- As a buyer who checked out anonymously and then created an account, I want my past orders linked to my account automatically after email verification so that my full purchase history is accessible.
- As an anonymous buyer on the order tracking page, I want a dismissible invitation to create an account so that I can optionally save my order history without being forced to register.

## Specific Requirements

**my-orders page (`/s/[subdomain]/my-orders`)**
- New page at `app/[locale]/s/[subdomain]/my-orders/page.tsx` inside the existing storefront shell layout (inherits header, footer, theme CSS variables)
- Check session server-side with `createClient()` from `@/lib/supabase/server`; if no authenticated user, call `redirect('/login?redirect=/s/[subdomain]/my-orders')`
- Fetch the DB user via their Supabase ID, then call a new `getBuyerOrdersAction(userId, storeId, page)` scoped to the current store only
- Render a new `BuyerOrdersContainer` server component handling empty, error, and list states; the list delegates to a client component `BuyerOrdersList` for "load more" interaction
- Offset-based pagination using `STOREFRONT_PAGE_SIZE = 20` consistent with the existing storefront pagination constant; a "Cargar más" button appends next page results via `useTransition`

**Storefront order card (`StorefrontOrderCard`)**
- New component at `features/storefront/components/storefront-order-card.tsx` with its prop types in `features/storefront/types/`
- Show: `saleNumber` (padded to 4 digits), formatted date, total with currency, `lifecycleStatus` badge using shadcn `Badge`
- "Ver pedido" link to `/s/[subdomain]/orders/[orderId]` using `Link` from `@/i18n/navigation`
- WhatsApp button using the same URL construction and green border styling from `order-tracking-client.tsx` when `branchPhone` is present; message includes order number and total

**Buyer orders action and data layer**
- New `getBuyerOrdersAction` at `features/storefront/orders/actions/get-buyer-orders.action.ts` using `actionWrapper`; accepts `userId`, `storeId`, and `page` (1-indexed)
- New `getBuyerOrdersData` at `features/storefront/orders/data/get-buyer-orders.data.ts`; Prisma query with `where: { userId, storeId }`, ordered `createdAt DESC`, selects `id, saleNumber, createdAt, total, currency, lifecycleStatus`, includes `branch { phone, name }`
- Return shape includes total count so the client can show/hide "Cargar más"

**Anonymous order claim flow**
- After session confirmation in `app/auth/callback/route.ts`, count unclaimed orders across all stores: `Order.userId IS NULL AND Order.customerEmail = user.email`
- If count > 0: redirect to `/${locale}/my-orders/claim?count={n}` (new protected page) before the existing accept-terms/dashboard redirect
- New page `app/[locale]/my-orders/claim/page.tsx` — server-side session check, then renders the count and a single CTA button "Vincular mis pedidos" (no preview list)
- CTA calls new `claimAnonymousOrdersAction` at `features/auth/actions/claim-anonymous-orders.action.ts` using `actionWrapper`; the action uses `requireAuth`, then runs `prisma.order.updateMany({ where: { userId: null, customerEmail: authUser.email }, data: { userId: dbUser.id } })`, then fire-and-forget `sendEmail` with new `OrdersClaimedEmail` template, then redirects to dashboard
- The `updateMany` call is the atomicity guarantee — single Prisma call covers all stores at once

**Claim confirmation email**
- New `OrdersClaimedEmail.tsx` at `features/global/components/email-templates/OrdersClaimedEmail.tsx`
- Props: `{ email: string; orderCount: number }` — message confirms how many orders were linked
- Follow the exact dark-themed structure of `WelcomeEmail.tsx` (same HTML skeleton, BRAND_COLOR, LANZATE_URL constants, header/footer sections)
- Export from `features/global/components/email-templates/index.ts`

**Post-checkout banner on tracking page**
- Extend `getStorefrontOrderTrackingData` to return `userId: order.userId | null` and `customerEmail: order.customerEmail | null` in the result shape (and update `OrderTrackingData` type)
- New `PostCheckoutBanner` client component at `features/storefront/components/post-checkout-banner.tsx`; render inside `OrderTrackingClient` when `data.userId === null`
- On mount: read `localStorage.getItem('lanzate_banner_dismissed_' + orderId)`; if truthy, do not render
- Dismiss X button: `localStorage.setItem(...)` + hide banner via local state
- CTA button links to `/signup?email={encodeURIComponent(customerEmail)}` — no inline form

**Signup email pre-fill**
- `app/[locale]/(public)/signup/page.tsx` reads `searchParams.email`; validates it as a proper email format server-side; passes as `defaultEmail?: string` prop to `SignupForm`
- `SignupForm` accepts `defaultEmail?: string` and passes it as `defaultValues: { email: defaultEmail }` to the `Form` component; never expose raw URL param without sanitization

**Storefront header account icon**
- Inside `StorefrontHeader` (async server component), call `createClient()` and `supabase.auth.getUser()` to detect session
- Authenticated: circular avatar showing the first initial of `user.email` (uppercase) linking to `/s/${store.subdomain}/my-orders`; apply the same color/style already used for the store initial avatar (`bg-sf-primary text-white`)
- Unauthenticated: `UserRound` Lucide icon as a ghost button linking to `/login?redirect=/s/${store.subdomain}/my-orders`
- Place the account icon immediately to the left of the existing `CartHeaderButton` group; both icons sit at the right edge consistent with current layout

## Existing Code to Leverage

**`features/storefront/components/order-tracking-client.tsx` — WhatsApp button pattern**
- Replicate the `whatsappUrl` construction (strip non-digits from phone, `padStart(4,'0')` for order number, `encodeURIComponent` for message) and the green border `<a>` anchor styling in `StorefrontOrderCard`

**`features/storefront/components/storefront-header.tsx` — server component extension**
- Extend directly; `store.subdomain` is already available from existing `StorefrontHeaderProps`; call `createClient()` at the top of the async function alongside the existing `getTranslations` call

**`backup/features/orders/components/my-orders-container.tsx` — container structure**
- Adapt the three-state server component pattern (auth check → action call → empty/error/list) for `BuyerOrdersContainer`; replace the backup's `getUserInfo` + `getUserOrdersAction` with the new `createClient` session check + `getBuyerOrdersAction`

**`backup/features/orders/components/order-card.tsx` — card layout reference**
- Use as a visual reference for card structure (number, date, total, status, CTA); implement from scratch as `StorefrontOrderCard` using current codebase patterns (`@/i18n/navigation` Link, shadcn Card/Badge/Button)

**`features/global/components/email-templates/WelcomeEmail.tsx` — email template pattern**
- Copy the exact HTML structure (Tailwind dark theme, BRAND_COLOR, LANZATE_URL, header/body/Hr/footer sections) for `OrdersClaimedEmail`

**`app/auth/callback/route.ts` — claim hook insertion point**
- Insert the claimable order count check after `dbUser` is resolved (created or found) and before the final `redirect`; add a raw Prisma count call (`prisma.order.count(...)`) rather than going through the action layer (route handler, not a server action)

## Out of Scope

- Storefront-specific auth pages (`/s/[subdomain]/login` or `/s/[subdomain]/signup`)
- Buyer account settings page within the storefront
- Per-store claim scoping (claim is always cross-store)
- Inline mini-registration form on the tracking page
- Preview list of claimable orders before confirming claim
- Email notifications to buyers for new orders placed (only the claim confirmation email is in scope)
- Real-time / push notifications for orders
- Buyer profile page or avatar upload
- WhatsApp message including full item list in `StorefrontOrderCard` (order number + total only)
