# Spec Requirements: Buyer History & Identity (Sprint 4)

## Initial Description

Sprint 4 — Historial del comprador e identidad. Rama: feature/buyer-history-identity. Tres partes: (a) /s/[subdomain]/my-orders — lista de órdenes del comprador logueado en esa tienda (filtrar por userId + storeId), link a tracking existente /s/[subdomain]/orders/[orderId]; (b) flujo anónimo→cuenta→claim: si el comprador hizo órdenes como guest (userId null, customerEmail=X) y luego crea cuenta con ese email, ofrecerle asociar sus compras anteriores; (c) banner post-checkout para anónimos en la tracking page: "Guardá tu historial, creá una cuenta" con email pre-rellenado. Schema V4 ya implementado (Order tiene userId nullable, customerEmail, storeId). Auth con Supabase/next-intl. Backup tiene my-orders en backup/app/[locale]/s/[subdomain]/my-orders/. storefront ya tiene checkout y tracking page funcionando.

## Requirements Discussion

### First Round Questions

**Q1:** The storefront header currently has no login/account link. I'm assuming we need to add an account avatar/icon to the storefront header that shows the buyer's avatar (or initials) linking to `/s/[subdomain]/my-orders` when logged in, and a person icon linking to login with redirect when not logged in. Is that correct, or should my-orders be accessible only via direct URL and the post-checkout banner?
**Answer:** Yes — add an account avatar/icon to the storefront header. If logged in: show avatar (or initials) linking to `/s/[subdomain]/my-orders`. If not logged in: show a person icon linking to login with redirect.

**Q2:** The existing login/signup at `/[locale]/(public)/login` and `/[locale]/(public)/signup` are used by store owners. When a buyer at `/s/[subdomain]/my-orders` needs to authenticate, should we redirect to existing pages with `?redirect=/s/[subdomain]/my-orders`, or build storefront-specific auth pages inside the `/s/[subdomain]/` route?
**Answer:** Use the existing `/login` and `/signup` pages with a `?redirect=/s/[subdomain]/my-orders` param. No storefront-specific auth pages — that's too much scope for now.

**Q3:** Is the claim flow scoped to the current store only, or does it claim orders across all stores where `customerEmail` matches? And should the claim prompt appear automatically after email verification, or only when the buyer manually visits my-orders?
**Answer:** Scope: claim orders across ALL stores where `customerEmail` matches (not just the current store). The user expects all their purchases to be theirs regardless of store. Trigger: automatic after email verification (that's when the email is confirmed as legitimate). Do NOT require the user to manually visit my-orders to trigger it.

**Q4:** Should the claim prompt show the buyer a list of their claimable orders before confirming, or a single button with a summary count?
**Answer:** Single button, no preview list. Show a summary count: "Tenés 3 pedidos anteriores con este email" and a single CTA "Vincular mis pedidos". No detailed list to review.

**Q5:** For the post-checkout banner, should clicking the CTA link to `/signup?email=customerEmail` with email pre-filled, or open an inline mini-registration form on the tracking page? And should the banner be dismissible?
**Answer:** Link to `/signup?email=customerEmail` with email pre-filled (reuse existing signup flow). Banner IS dismissible with an X button. Do NOT implement inline mini-registration form.

**Q6:** Should the my-orders card be simple (order number, date, total, status badge + "Ver pedido" link) or implement the rich backup OrderCard with inline actions?
**Answer:** Simple card (order number, date, total, status badge) with: "Ver pedido" link to the existing `/s/[subdomain]/orders/[orderId]` tracking page, and a WhatsApp contact button if the branch has a phone number (pattern already exists in tracking page — reuse it). No other inline actions needed.

**Q7:** Are email notifications, pagination, and the storefront header account icon all out of scope for this sprint?
**Answer:** Email notification (via Resend, already integrated) when anonymous orders are claimed IS in scope. Basic "load more" / pagination on my-orders if the user has many orders IS in scope. The storefront header account icon/avatar IS in scope. Out of scope: buyer account settings page within the storefront, per-store claim (we're doing cross-store).

### Existing Code to Reference

**Similar Features Identified:**
- Feature: Backup my-orders page and container - Path: `backup/app/[locale]/s/[subdomain]/my-orders/page.tsx`, `backup/features/orders/components/my-orders-container.tsx`
- Feature: Backup order card component - Path: `backup/features/orders/components/order-card.tsx`
- Feature: Backup get-user-orders action and data - Path: `backup/features/orders/actions/get-user-orders.action.ts`
- Feature: Existing order tracking client (WhatsApp button pattern) - Path: `features/storefront/components/order-tracking-client.tsx`
- Feature: Existing storefront header (to extend with account icon) - Path: `features/storefront/components/storefront-header.tsx`
- Feature: Existing auth signup/login actions - Path: `features/auth/actions/handle-signup.action.ts`, `features/auth/actions/handle-login.action.ts`
- Feature: Existing email confirmation handler - Path: `features/auth/components/EmailConfirmedHandler.tsx`, `app/[locale]/(public)/auth/email-confirmed/page.tsx`
- Feature: Existing get-current-user action - Path: `features/auth/actions/get-current-user.action.ts`
- Feature: Storefront layout/context - Path: `app/[locale]/s/[subdomain]/layout.tsx`, `features/storefront/context/`

### Follow-up Questions

None required — all answers were clear and complete.

## Visual Assets

### Files Provided:
No visual assets provided.

### Visual Insights:
No visual assets to analyze.

## Requirements Summary

### Functional Requirements

**Part A — my-orders page (`/s/[subdomain]/my-orders`)**
- Protected route: redirect unauthenticated buyers to `/login?redirect=/s/[subdomain]/my-orders`
- Fetch orders filtered by `userId` AND `storeId` (not global across stores)
- Display a list of order cards showing: order number, date, total, status badge, "Ver pedido" link to `/s/[subdomain]/orders/[orderId]`, and WhatsApp contact button if branch has a phone (reuse pattern from `order-tracking-client.tsx`)
- Basic pagination or "load more" to handle buyers with many orders
- Empty state when the buyer has no orders for this store
- Error state if data fetch fails

**Part B — Anonymous → Account → Claim flow**
- Trigger: automatic immediately after email verification (when Supabase fires the email confirmation callback, currently handled at `/auth/email-confirmed`)
- Scope: claim ALL orders across ALL stores where `Order.userId IS NULL AND Order.customerEmail = verifiedEmail`
- UX: show a summary only — "Tenés X pedidos anteriores con este email" — with a single CTA "Vincular mis pedidos"
- On confirmation: UPDATE orders to set `userId = newUser.id` for all matching anonymous orders
- Post-claim: send an email notification (via Resend) confirming to the user that their orders were associated
- If no claimable orders exist: skip the UI prompt entirely, proceed normally

**Part C — Post-checkout banner on tracking page**
- Show banner only when the order has `userId IS NULL` (anonymous order)
- Banner text: "Guardá tu historial, creá una cuenta" with a CTA button linking to `/signup?email={customerEmail}` with the email pre-filled
- Banner is dismissible with an X button (dismiss persists for the session or via localStorage keyed to orderId, so it doesn't reappear on page refresh)
- The existing signup form at `/signup` should accept and pre-fill the `email` query param
- No inline mini-registration form

**Part D — Storefront header account icon**
- When buyer is authenticated: show avatar (initials fallback) in the header, linking to `/s/[subdomain]/my-orders`
- When buyer is not authenticated: show a person/user icon linking to `/login?redirect=/s/[subdomain]/my-orders`
- Extend the existing `StorefrontHeader` component (server component) — read current session/user on the server

### Reusability Opportunities
- `backup/features/orders/components/my-orders-container.tsx` — adapt container pattern but add `storeId` filter and replace old action call
- `backup/features/orders/components/order-card.tsx` — reference for card layout; build a simpler storefront-scoped version
- `backup/features/orders/actions/get-user-orders.action.ts` — replace with new action that accepts `userId + storeId`
- `features/storefront/components/order-tracking-client.tsx` — WhatsApp button construction logic to reuse in the order card
- `features/storefront/components/storefront-header.tsx` — extend to add account icon/avatar
- `features/auth/components/EmailConfirmedHandler.tsx` and `app/[locale]/(public)/auth/email-confirmed/page.tsx` — hook the claim flow into the email confirmation step
- `features/auth/actions/handle-signup.action.ts` — reference for how the user email is confirmed post-signup
- Email service pattern at `features/global/services/email.service.ts` — use for claim confirmation email via Resend

### Scope Boundaries

**In Scope:**
- `/s/[subdomain]/my-orders` page (authenticated buyers, scoped to current store)
- Storefront header account icon/avatar (login vs. logged-in state)
- Redirect to `/login?redirect=...` for unauthenticated access to my-orders
- Cross-store anonymous order claim triggered on email verification
- Claim confirmation email via Resend
- Post-checkout banner on tracking page for anonymous orders (dismissible, links to `/signup?email=...`)
- Pre-filling the `email` query param on the existing `/signup` page
- Basic "load more" pagination on the my-orders list

**Out of Scope:**
- Storefront-specific auth pages (no `/s/[subdomain]/login` or `/s/[subdomain]/signup`)
- Buyer account settings page within the storefront
- Per-store claim scoping (claim is always cross-store)
- Inline mini-registration form on the tracking page
- Preview list of claimable orders before confirming claim
- Email notifications about new orders to the buyer (beyond the claim confirmation)

### Technical Considerations
- Order schema V4 already has `userId` (nullable), `customerEmail`, and `storeId` fields — no migrations needed
- The claim UPDATE must be transactional: set `userId` on all matching rows atomically
- The storefront header is a server component; detecting auth state server-side requires reading the Supabase session via `createClient()` from the server util
- The email-confirmed page/handler is already in place at `app/[locale]/(public)/auth/email-confirmed/` — the claim logic should integrate here
- WhatsApp URL construction for the order card must handle orders that may span multiple branches — use `branchPhone` from the order's branch relation
- The `?email=` pre-fill on the signup page should sanitize/decode the param before populating the input field (never trust raw URL params for form pre-fill without sanitization)
- Banner dismissal should use `localStorage` keyed to `orderId` so it survives page refreshes without server state
- The my-orders query filters by both `userId` and `storeId` — ensure the Prisma query uses both fields and is indexed appropriately
- Pagination: use cursor-based or offset-based "load more" consistent with how other list queries are done in the codebase
