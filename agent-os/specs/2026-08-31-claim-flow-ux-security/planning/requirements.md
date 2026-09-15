# Spec Requirements: Claim Flow UX & Security

## Initial Description

Mejorar UX y seguridad del flujo /my-orders/claim. El flujo ya existe pero tiene problemas: página muestra solo conteo sin lista real, botón único hace updateMany ciego, redirige al dashboard sin resumen post-claim, layout con contenido flotando en vacío visual.

Cambios necesarios:
1. Fetchear órdenes reales server-side y mostrar lista (número de venta, tienda, total, fecha) antes de confirmar
2. Tres opciones: "Vincular todos" / "Elegir cuáles" (checkboxes) / "No son mis pedidos"
3. Post-claim: redirigir a /my-orders con banner "Se vincularon N pedidos → Ver pedidos"
4. Si rechaza todo: skip claim, redirigir al dashboard sin ruido
5. Layout con estructura visual apropiada

## Requirements Discussion

### First Round Questions

**Q1:** The brief says "redirect to /my-orders with success banner" after claiming — but there is no global `/my-orders` page. That route only exists under `/s/[subdomain]/my-orders` (scoped to a single store). Since the claim flow is cross-store, should we create a new global `/[locale]/my-orders` page, or redirect to `/dashboard`?

**Answer:** Option A — create a new global `/my-orders` page that lists all user orders across all stores. Redirect there after claiming with a banner.

**Q2:** For the post-claim success banner ("Se vincularon N pedidos → Ver pedidos"), should it be via URL searchParam (`?claimed=N`) so the server renders a static dismissible banner, or via a client-side toast?

**Answer:** Via searchParam `?claimed=N`. The server reads the param and renders a static dismissible banner at the top of the /my-orders list.

**Q3:** When the user clicks "Elegir cuáles" to enter checkbox mode, should checkboxes start all-checked (opt-out) or all-unchecked (opt-in)?

**Answer:** All checkboxes start CHECKED (opt-out pattern). The user unchecks the ones they don't want to claim.

**Q4:** Confirming "No son mis pedidos" behavior — silent redirect to /dashboard with no DB writes or logging. The memory note mentioned flagging rejections to store owners, but the brief marks that out of scope. Correct?

**Answer:** Silent skip — simple redirect to /dashboard (or /my-orders if already there) with no DB writes or logging.

**Q5:** The original brainstorm mentioned a fast-path: skip the confirmation list and auto-claim blindly if exactly one order AND placed within the last 24 hours. Should this shortcut be included?

**Answer:** OUT OF SCOPE. Always show the confirmation list regardless of order count or age.

**Q6:** Claimable orders span multiple stores. Should we show `store.name` (the merchant/brand name) alongside `branch.name` in each order row?

**Answer:** YES — show `store.name` alongside branch name so the user can identify which merchant each order belongs to.

**Q7:** When a user uses "Elegir cuáles" and confirms only some orders, the unchosen ones remain with `userId = null` permanently and will resurface on future logins. Is that acceptable, or should unchosen orders be marked so they don't reappear? The user also asked: how could orders placed with the wrong email be recovered or reassigned?

**Answer:** Unclaimed orders remain with `userId = null` permanently and will reappear on future logins — no rejection flag saved. For the wrong-email recovery problem, a minimal "unclaim order" capability should be included in the admin orders panel as part of this spec: a single action on an individual order that sets `userId` back to `null`. A more complete admin recovery flow (bulk unclaim, email filtering, audit log) is deferred to a future spec.

### Existing Code to Reference

**Similar Features Identified:**
- Feature: PostCheckoutBanner — Path: `features/storefront/components/post-checkout-banner.tsx`
  - Dismissible banner pattern with X button and CTA. Relevant for the post-claim success banner design.
- Feature: BuyerOrdersContainer / BuyerOrdersList / StorefrontOrderCard — Path: `features/storefront/components/`
  - Order list with card design, status badge, formatted date/total. Relevant for the claimable orders list UI.
- Feature: getBuyerOrdersData — Path: `features/storefront/orders/data/get-buyer-orders.data.ts`
  - Prisma select shape for order list rows. Needs adaptation to query by email + userId=null + include store.name instead of filtering by storeId.
- Feature: claimAnonymousOrdersByEmailData — Path: `features/storefront/orders/data/claim-anonymous-orders-by-email.data.ts`
  - Existing updateMany for claiming all orders. Needs a companion function for selective claim by IDs.
- Feature: countClaimableOrdersByEmailData — Path: `features/storefront/orders/data/count-claimable-orders-by-email.data.ts`
  - Used by auth callback; the new server-side fetch on the claim page replaces the need to pass count via searchParam.
- Feature: claimAnonymousOrdersAction — Path: `features/auth/actions/claim-anonymous-orders.action.ts`
  - Existing claim-all action. Needs a new selective variant that accepts an array of order IDs.
- Feature: Container — Path: `features/global/components/container.tsx`
  - Used by the current claim page for layout; retain for the new /my-orders page.

### Follow-up Questions

**Follow-up 1:** The wrong-email recovery scenario — where a buyer typed someone else's email during checkout and those orders appear in the wrong person's claim flow — is a real edge case. My recommendation was to address recovery at the admin level (store admin sets userId back to null on an individual order). Should this be in scope for this spec or deferred?

**Answer:** Include a minimal "unclaim order" capability in the admin orders panel as part of this spec. A single action on an individual order that sets `userId` back to `null`. A more complete admin recovery flow (bulk unclaim, filtering by email, audit log) is deferred and captured in `project_order_unclaim_future.md` memory.

## Visual Assets

No visual assets provided.

## Requirements Summary

### Functional Requirements

**Claim Page (`/[locale]/my-orders/claim`)**
- Fetch claimable orders server-side (where `userId = null AND customerEmail = authUser.email`) — do not trust the `count` searchParam for display
- Display each order as a card/row showing: sale number (padded), store name, branch name, total with currency, and formatted date
- Present three action modes:
  - "Vincular todos" — primary CTA; claims all listed orders in a single action
  - "Elegir cuáles" — switches view to checkbox mode; all checkboxes start CHECKED; user unchecks to exclude; shows "Vincular seleccionados" button (disabled if none checked)
  - "No son mis pedidos" — secondary/ghost action; no DB changes; redirects to /dashboard silently
- After successful claim: redirect to `/[locale]/my-orders?claimed=N` where N is the count of orders actually claimed
- Layout must use proper visual structure — not floating content in empty space

**New Global My Orders Page (`/[locale]/my-orders`)**
- New route listing all of the authenticated user's orders across all stores
- Reads `?claimed=N` searchParam and renders a static dismissible success banner at the top when present: "Se vincularon N pedidos" with a "Ver pedidos" anchor (scrolls or links within the page)
- The banner is dismissible (client component with local state; not persisted to localStorage since it's a one-time post-claim message)
- Otherwise shows a paginated or grouped list of all orders across all stores, ordered by date descending
- Requires auth; redirect to /login if unauthenticated

**Selective Claim Action**
- New server action (or variant of existing) that accepts an array of order IDs to claim
- Must validate server-side: each ID must have `userId = null AND customerEmail = authUser.email` — prevents ID injection
- Returns count of orders actually updated
- Sends the existing confirmation email (same as the current claim-all action)

**Admin Unclaim Action (minimal)**
- In the existing admin orders detail panel (or orders list), expose a single "Desclamar orden" action per order
- Action sets `userId = null` on the targeted order
- Only available to store admins/owners (RBAC check)
- No audit log in this spec (deferred)
- Scoped to orders belonging to the admin's store only

### Reusability Opportunities
- Adapt `StorefrontOrderCard` or create a leaner version for the claim list (no WhatsApp button, no "Ver pedido" link needed pre-claim)
- Adapt `PostCheckoutBanner` pattern for the post-claim success banner on /my-orders
- Adapt `getBuyerOrdersData` query shape for `getClaimableOrdersByEmailData` (swap storeId filter for email + userId=null filter; add `store.name` to select)
- Reuse `claimAnonymousOrdersByEmailData` for the "Vincular todos" path; create `claimSelectedOrdersByIdsData` for the selective path
- Reuse `Container` component for /my-orders page layout
- Reuse existing `requireAuth` utility in new actions

### Scope Boundaries

**In Scope:**
- Rewrite `/[locale]/my-orders/claim` page to fetch real order list server-side
- Three-mode UI: claim-all, selective checkbox (opt-out, all-checked default), reject-all
- New global `/[locale]/my-orders` page (cross-store order list)
- Post-claim success banner via `?claimed=N` searchParam
- New `getClaimableOrdersByEmailData` data function (email + userId=null + store.name)
- New selective claim action accepting order ID array with server-side email ownership validation
- Minimal admin "unclaim order" action (set userId = null, scoped to store, RBAC gated)
- Silent reject-all redirect to /dashboard with no DB writes

**Out of Scope:**
- Auto-claim fast-path (single order within 24hrs) — always show list
- Flagging rejected orders to store owners
- Rejection history log or audit trail for claim/unclaim events
- Bulk unclaim, email-based admin filtering, full audit log (deferred to `feature/order-claim-admin-recovery`)
- StoreCustomer model integration
- Admin notifications when orders are unclaimed
- Persistent localStorage dismiss state for the success banner (one-time param is sufficient)

### Technical Considerations
- The claim page is under `app/[locale]/my-orders/claim/` — outside subdomain routing, uses base `[locale]` layout
- The new `/my-orders` page goes alongside it at `app/[locale]/my-orders/page.tsx`
- Orders are cross-store; the data function must join `store { name }` in the Prisma select
- The `?claimed=N` searchParam must be read as a `Promise<SearchParams>` in the new page (Next.js App Router pattern matching existing pages)
- The selective claim action must filter by both ID array AND `userId = null AND customerEmail = authUser.email` to prevent claiming orders that have already been assigned or belong to a different email
- The admin unclaim action lives in the existing admin orders feature area (`features/sales` or wherever the admin order detail panel lives); check `app/[locale]/(private)/stores/[subdomain]/orders/[orderId]/page.tsx`
- Checkbox state in "Elegir cuáles" mode is client-side only (useTransition + local state) — no URL state needed
- The `ClaimPageProps` type in `features/auth/types/components.ts` will need updating to reflect that `count` searchParam is no longer used for display (or remove it if the server always fetches fresh)
- Email sending after selective claim should use the same `OrdersClaimedEmail` template, passing the actual claimed count
