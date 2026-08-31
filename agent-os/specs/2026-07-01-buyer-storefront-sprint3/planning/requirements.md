# Spec Requirements: Buyer Storefront Sprint 3

## Initial Description

Storefront del comprador (Sprint 3) — `/s/[subdomain]/...`. Incluye: página de producto individual con variantes, carrito React + localStorage + persistencia server, checkout con formulario, métodos de pago (PICKUP/DELIVERY/métodos configurados en BranchPaymentMethod), página de confirmación de orden. También MercadoPago (Checkout Pro o Bricks) para órdenes del storefront. El schema V4 ya está implementado (OrderFulfillment, InventoryReservation, etc.). El backup tiene features/cart/ y features/checkout/ pero basados en schema simple — hay que adaptar al V4. Ya existe webhook handler para OrderPaymentWebhookEvent. BranchPaymentMethod ya tiene campos MP (aliasMp, paymentLink, qrImageUrl).

---

## Requirements Discussion

### First Round Questions

**Q1:** The existing `createStorefrontOrderAction` calls `requireAuth`. Should Sprint 3 support anonymous/guest checkout (no login required), or do buyers need a Lanzate account?
**Answer:** Yes, support anonymous/guest checkout. No Lanzate account required. Collect name, email, and phone in the checkout form.

**Q2:** The existing `createMercadoPagoOrderCheckoutAction` already returns a redirect URL (Checkout Pro style). Should we keep Checkout Pro (redirect) or switch to MercadoPago Bricks (embedded widget)?
**Answer:** Use MercadoPago Bricks — embedded widget, buyer stays on our page. Checkout Pro redirect is NOT preferred.

**Q3:** For multi-branch stores, how does the buyer select a branch? I assumed a branch selector filtered by fulfillment type, with branches disabled if they have no stock for the selected items.
**Answer:** Yes, show a branch selector. Disable a branch if it has no stock for the selected items (with a warning if possible). Filter branches by fulfillment type as well.

**Q4:** For non-MP payment methods (CASH, TRANSFER, ALIAS), I assumed the flow is: create order as OPEN + UNPAID → show payment instructions on the confirmation page. The user asked if there is a UX improvement suggestion for that step.
**Answer:** User agrees with the described flow. They asked for a UX recommendation if it adds value.

**Recommendation (payment instructions UX):** Keep the flow as two steps rather than three. After order creation, redirect to the confirmation page. On the confirmation page, render a visually prominent "Payment Instructions" card near the top — before the order summary — that contains the relevant details (CBU, alias, QR image, or bank info) and a "Copy alias" / "Copy CBU" button. This one-page approach is simpler than an intermediate modal and still gives the buyer everything they need at a glance. A secondary "Share instructions" link (opens native share on mobile) adds value on mobile without adding screen complexity.

**Q5:** "Persistencia server" in the raw idea — does this mean a DB cart table, or client-only localStorage + context with the order created at checkout?
**Answer:** Client-only (localStorage + React context) is fine. No server-side cart persistence needed. User asked for a recommendation on best approach.

**Recommendation (cart architecture):** localStorage + React context is the right choice for this use case. Small business storefront buyers follow a short, linear session — browse → add to cart → checkout — with no cross-device sync needed. A `CartContext` provider wraps the storefront layout, backed by a `useCartStorage` hook that reads/writes to localStorage on every mutation. The cart state stores: items array (variantId, productId, quantity, price snapshot, name, image URL), selected branchId, and selected fulfillmentType. A persistent cart drawer (slide-in panel from the right) lets buyers review and modify the cart without leaving the product page.

**Q6:** What address fields are required for DELIVERY fulfillment?
**Answer:** Street + number, floor/apartment (optional), neighborhood/barrio (optional), between-streets reference / entre calles (optional), city, province, postal code, delivery notes (optional). These are standard Argentine address fields.

**Q7:** Should the order confirmation page also serve as a buyer-facing order tracking page the buyer can bookmark?
**Answer:** Yes, make it serve as a live tracking page too. User asked for a recommendation on approach complexity.

**Recommendation (order tracking):** Implement simple interval polling (every 30 seconds via `setInterval` in a client component) that refetches the order status using a public action that does NOT require auth — only the orderId + a short-lived token or the order's public reference is needed to view it. Display a status timeline using `OrderEvent` records already written by the V4 backend. No WebSockets needed for Sprint 3. Add a "Refresh" button the buyer can tap manually. This is low complexity, gives clear real value (buyer sees when order moves to IN_PREPARATION, READY_FOR_PICKUP, etc.), and does not require any new schema work.

**Q8:** Are there specific exclusions for Sprint 3?
**Answer:** User trusts our judgment on what's feasible. Suggest reasonable exclusions.

**Recommended exclusions for Sprint 3:**
- Product reviews (no review schema yet)
- Product recommendations / related products upsell
- Coupon / discount codes
- Saved addresses (requires auth and address book schema)
- Order chat between buyer and store
- DIGITAL fulfillment type (complex download/link delivery logic — schema exists but UX needs a dedicated spec)
- Stock-out pre-order / waitlist (AWAITING_STOCK status exists in schema, defer UX to future sprint)
- Loyalty points or rewards
- Multi-currency or tax calculation beyond what the V4 schema already stores

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Storefront order creation — Path: `features/storefront/orders/`
  - `actions/create-storefront-order.action.ts` — already implements order creation with V4 schema; must be adapted for guest (remove `requireAuth`)
  - `actions/create-mercadopago-order-checkout.action.ts` — must be replaced/extended for Bricks flow (currently returns redirect URL)
  - `services/create-storefront-order.service.ts` — idempotency + retry logic, can be reused as-is
  - `schemas/create-storefront-order.schema.ts` — yup schema for order creation input; extend with customer fields validation
  - `data/create-storefront-order.data.ts` — V4-aware data layer with inventory locking; reuse as-is
  - `data/get-storefront-order-result.data.ts` — used for idempotency check and can be extended for the tracking page query

- Feature: Storefront layout and context — Path: `features/storefront/`
  - `context/storefront-context.tsx` — provides `StorePublicData` to all storefront client components; the `CartContext` should be added alongside this pattern
  - `components/storefront-product-card.tsx`, `storefront-product-grid.tsx` — reuse for product display

- Feature: Storefront product detail page — Path: `app/[locale]/s/[subdomain]/products/[slug]/page.tsx`
  - Currently has `ProductVariantSection` with no "Add to Cart" integration; Sprint 3 adds that integration

- Feature: Sales / admin orders — Path: `features/sales/actions/`
  - `get-order-detail.action.ts` — reference for what order data is available; the tracking page uses a public variant of this
  - `update-order-fulfillment.action.ts` — reference for fulfillment state transitions (the tracking page displays these states)

- Feature: Existing webhook handler for `OrderPaymentWebhookEvent` — Path: check `app/api/` for MercadoPago webhook route; Bricks integration will trigger this same webhook

---

### Follow-up Questions

No follow-up questions were needed. All answers were sufficiently clear.

---

## Visual Assets

### Files Provided

No visual assets provided.

### Visual Insights

No visual analysis available.

---

## Requirements Summary

### Functional Requirements

**Cart (client-only, localStorage + React context)**
- `CartContext` provider wraps the entire storefront layout
- Cart state stores: items (variantId, productId, quantity, price snapshot at add-time, product name, image URL), selected branchId, selected fulfillmentType
- A persistent cart drawer (slide-in panel) is accessible from the storefront header at all times
- Cart persists across page navigations and browser refresh via localStorage
- Adding the same variant twice increments quantity instead of duplicating the line
- Buyer can change quantity (+/-) or remove items from the cart drawer
- Cart displays line totals and order subtotal in real time

**Product Detail Page — Add to Cart**
- The existing product detail page at `/s/[subdomain]/products/[slug]` gains an "Add to Cart" client button
- Variant must be selected before the button is enabled
- Button triggers cart context mutation; cart drawer opens automatically after adding
- Show stock-unavailable state if variant has no available inventory (disable button)

**Checkout Page (`/s/[subdomain]/checkout`)**
- Guest checkout only — no Lanzate account required
- **Customer info section**: name (required), email (required), phone (optional)
- **Branch selector section**: card list or dropdown of available branches; filter by fulfillmentType; disable branches with insufficient stock for any cart item; show a tooltip or badge explaining why a branch is disabled
- **Fulfillment type selector**: PICKUP or DELIVERY (DIGITAL excluded from Sprint 3); options shown are the intersection of what the buyer chose and what the selected branch supports
- **Delivery address section** (shown only when DELIVERY is selected): street + number (required), floor/apt (optional), barrio/neighborhood (optional), entre calles / between-streets reference (optional), city (required), province (required), postal code (required), delivery notes (optional)
- **Payment method section**: list of `BranchPaymentMethod` records where `showInStorefront = true` and `isEnabled = true` for the selected branch; show label, surcharge if applicable; for MERCADOPAGO method, show MercadoPago Bricks widget inline; for other methods (CASH, TRANSFER, ALIAS, CARD), show a confirmation-only button
- **Order summary sidebar/section**: lists cart items, quantities, prices, subtotal, and surcharge for the selected payment method
- Form validated with yup before submission

**MercadoPago Bricks Integration**
- When buyer selects the MERCADOPAGO payment method, render MercadoPago Bricks payment widget inline on the checkout page
- On successful Bricks payment callback: call `createStorefrontOrderAction` (or create order first, then pass orderId to Bricks preference), then redirect to confirmation page
- The existing webhook handler for `OrderPaymentWebhookEvent` handles the async payment confirmation from MercadoPago — no changes needed there

**Order Creation (Server Action — Guest-compatible)**
- `createStorefrontOrderAction` must be adapted to support guest checkout (remove `requireAuth` dependency, or create a separate `createGuestStorefrontOrderAction`)
- Order created with `channel: STOREFRONT`, `lifecycleStatus: OPEN`, `paymentStatus: UNPAID` (for non-MP methods) or `PAID` (after successful Bricks payment confirmation)
- `clientReferenceId` (UUID generated client-side) passed for idempotency — prevents duplicate orders on retry
- Customer name, email, phone stored on the order record

**Order Confirmation + Tracking Page (`/s/[subdomain]/orders/[orderId]`)**
- Publicly accessible — no auth required; the orderId (or a short public token) in the URL is sufficient to view
- **Payment instructions card** (non-MP methods only): prominently displayed near the top; shows CBU, alias, QR image (`qrImageUrl`), bank name, account holder — whichever fields are populated; includes "Copy alias" and "Copy CBU" clipboard buttons; includes native share button on mobile
- **Order summary section**: items, quantities, prices, fulfillment type, branch name
- **Status timeline section**: renders `OrderEvent` records in chronological order showing lifecycle transitions
- **Live polling**: client component polls order status every 30 seconds using a public (no-auth) server action; shows "Last updated X seconds ago"; includes a manual "Refresh" button
- Page is bookmarkable and shareable (buyer can return to it later)

### Reusability Opportunities

- `features/storefront/orders/services/create-storefront-order.service.ts` — reuse idempotency + retry logic as-is
- `features/storefront/orders/data/create-storefront-order.data.ts` — reuse V4 inventory locking data layer as-is
- `features/storefront/context/storefront-context.tsx` — follow same pattern for CartContext
- `features/storefront/components/storefront-header.tsx` — extend to add cart icon + item count badge
- `features/sales/actions/get-order-detail.action.ts` — reference for order detail query shape; build a public (no-auth) variant for the tracking page
- Existing shadcn/ui components: Sheet (cart drawer), Card, Badge, Button, Select, Input, Separator, Tooltip
- `features/global/utils/action-wrapper.ts` and `format-response.ts` — use for all new actions
- Existing yup + react-hook-form patterns in the codebase for the checkout form

### Scope Boundaries

**In Scope:**
- Cart context + localStorage persistence
- Cart drawer UI component
- "Add to Cart" integration on the product detail page
- Checkout page with guest customer info, branch selector, fulfillment selector, delivery address form, payment method list
- MercadoPago Bricks embedded payment widget
- Non-MP payment methods (CASH, TRANSFER, ALIAS, CARD) — order creation + instructions display
- Guest-compatible order creation server action (no auth required)
- Order confirmation + live tracking page with polling and OrderEvent timeline
- Payment instructions card with clipboard and share actions
- i18n strings (es/en) for all new UI via next-intl

**Out of Scope:**
- Product reviews
- Product recommendations / upsell sections
- Coupon or discount codes
- Saved addresses (requires auth + address book schema)
- Order chat between buyer and merchant
- DIGITAL fulfillment type handling (download links, access tokens)
- Pre-order / waitlist flow for out-of-stock items (AWAITING_STOCK state)
- Loyalty points or rewards
- Multi-currency or tax line-item breakdown beyond what V4 already stores
- Buyer account registration or login from the storefront

### Technical Considerations

- Guest checkout requires removing or bypassing `requireAuth` in `createStorefrontOrderAction`; create a separate `createGuestStorefrontOrderAction` to keep the authenticated POS version intact
- MercadoPago Bricks requires a client-side SDK (`@mercadopago/sdk-react` or script tag); the preference object must be created server-side and passed to Bricks as `preferenceId`; the existing `createMercadoPagoOrderCheckoutService` creates a preference — evaluate if it can be reused for Bricks or needs a variant
- `clientReferenceId` (UUID v4, generated in the browser before submission) prevents duplicate orders if the network request is retried
- Branch stock availability check for the branch selector must read `VariantInventory` minus active `InventoryReservation` rows — same logic already used in `create-storefront-order.data.ts`; extract to a shared data helper
- Order tracking polling (30s interval) must use a lightweight public action that only returns status + OrderEvent list — not the full order object — to minimize DB load
- All new routes under `/s/[subdomain]/` inherit the existing storefront layout and StorefrontContext
- Cart context provider must be added to the `/app/[locale]/s/[subdomain]/layout.tsx` alongside the existing StorefrontContextProvider
- Follow existing patterns: functions (no classes), imports via `@/`, prop types in `types/` files, components call actions only (never services/data directly)
- All new server actions use `actionWrapper` + `formatSuccess`/`formatError`
