# Specification: Buyer Storefront Sprint 3

## Goal

Deliver a complete buyer-facing purchase flow on `/s/[subdomain]/...`: cart with localStorage persistence, guest checkout with branch/fulfillment/payment selection, MercadoPago Bricks embedded payment, and a bookmarkable order confirmation + live tracking page.

## User Stories

- As a buyer, I want to add products to a cart and complete checkout without creating an account, so that I can place an order quickly.
- As a buyer, I want to view my order status and payment instructions on a shareable page, so that I can track my order after purchase.

## Specific Requirements

**Cart Context and localStorage Persistence**
- Create `features/storefront/context/cart-context.tsx` following the exact same pattern as `storefront-context.tsx`: a context + provider function + a `useCart()` hook that throws if used outside the provider
- Cart state shape: `{ items: CartItem[], selectedBranchId: string | null, selectedFulfillmentType: 'PICKUP' | 'DELIVERY' | null }`; `CartItem` contains `variantId`, `productId`, `quantity`, `unitPrice` (price snapshot at add-time), `productName`, `imageUrl`
- A `useCartStorage` hook handles all reads and writes to `localStorage` under a stable key (e.g. `sf_cart_{storeId}`); mutations are: `addItem`, `removeItem`, `updateQuantity`, `clearCart`, `setBranch`, `setFulfillmentType`
- Adding a variant already in the cart increments quantity; it does not create a duplicate line
- Cart types go in `features/storefront/types/cart.types.ts`; constants (localStorage key prefix, max quantity) go in `features/storefront/constants/`
- `CartContextProvider` is added to `app/[locale]/s/[subdomain]/layout.tsx` wrapping children alongside the existing `StorefrontContextProvider`

**Cart Drawer UI**
- `features/storefront/components/cart-drawer.tsx` — a client component using shadcn/ui `Sheet` (side="right") that renders the full cart
- Drawer shows: line items with image, name, price, quantity stepper (+/–/remove), line total; order subtotal at the bottom; a "Go to Checkout" link-button to `/s/[subdomain]/checkout`; an empty-cart illustration when cart is empty
- `StorefrontHeader` is currently a server component; add a `CartHeaderButton` client component (icon button with item-count badge) that reads `useCart()` and is rendered client-side within the header area — do not convert the entire header to a client component
- The cart drawer open/close state lives in the `CartContext` (or a separate Zustand-like atom in context) so `addItem` can open it automatically

**Add to Cart on Product Detail Page**
- The existing `ProductVariantSection` at `features/products/components/product-variant-section.tsx` must be extended (or wrapped) with an "Add to Cart" client button
- Button is disabled until a variant is selected; button is disabled and shows a stock-unavailable badge if the selected variant has zero available inventory (`VariantInventory.quantity - active reservations <= 0`)
- On click: call `useCart().addItem(...)` with the selected variant data, then open the cart drawer
- Inventory availability for the button state is fetched once via a lightweight public action (`getVariantAvailabilityAction`) that returns `{ available: number }` per variant — this avoids ISR staleness for stock display

**Checkout Page (`/s/[subdomain]/checkout`)**
- New route: `app/[locale]/s/[subdomain]/checkout/page.tsx` (server component shell) + `features/storefront/components/checkout-form.tsx` (client component for the full form)
- Form has four ordered sections: (1) Customer info — name (required), email (required), phone (optional); (2) Branch + fulfillment selector; (3) Delivery address (rendered only when DELIVERY is selected); (4) Payment method picker
- Branch selector: fetch available branches for the store via a new `getStorefrontBranchesAction`; for each branch compute per-variant available stock using the same helper extracted from `create-storefront-order.data.ts` (`getAvailableQuantityData`); disable a branch card if any cart item exceeds available stock at that branch; show a tooltip explaining the reason
- Fulfillment type selector: show only PICKUP and DELIVERY; filter options to what the selected branch actually supports; DIGITAL is excluded
- Delivery address fields (all Argentine standard): street + number (required), floor/apt (optional), barrio (optional), entre calles (optional), city (required), province (required), postal code (required), delivery notes (optional)
- Payment method section: query `BranchPaymentMethod` records where `branchId = selectedBranchId`, `showInStorefront = true`, `isEnabled = true`; display label, method type, and surcharge; for `MERCADOPAGO` method render the Bricks widget inline; for all other methods show a "Place Order" confirmation button
- Order summary sidebar/card: always visible; shows cart items, quantities, unit prices, subtotal, and the surcharge for the selected payment method (computed client-side from `surchargeType` + `surchargeValue`)
- Checkout form validated with yup via `react-hook-form` before any server action is called; schema lives in `features/storefront/schemas/checkout.schema.ts`

**MercadoPago Bricks Integration**
- When buyer selects the MERCADOPAGO payment method, first call `createGuestStorefrontOrderAction` to create the order (UNPAID), then call `createMpBricksPreferenceAction(orderId)` which returns `{ preferenceId, orderPaymentId }`
- `createMpBricksPreferenceAction` is a new action that wraps a variant of `createMercadoPagoOrderCheckoutService` — it reuses the same preference creation logic but returns `preferenceId` instead of `checkoutUrl`
- Render `@mercadopago/sdk-react` `<Payment />` Bricks component passing `preferenceId`; on Bricks `onSubmit` success callback redirect to `/s/[subdomain]/orders/[orderId]`
- The existing webhook at `app/api/mercadopago/webhooks/orders/route.ts` handles async payment confirmation from MP — no changes needed there
- Load the MP SDK script only when the MERCADOPAGO payment method is selected to avoid loading it on every checkout page view

**Guest Order Creation Server Action**
- Create `createGuestStorefrontOrderAction` in `features/storefront/orders/actions/create-guest-storefront-order.action.ts` — identical to `createStorefrontOrderAction` but without the `requireAuth` call; pass `userId = null` (or a dedicated guest sentinel) to the service
- `createStorefrontOrderService` must accept `userId: string | null`; pass it through to `createStorefrontOrderData` which already writes `createdByUserId: null` and `customerUserId: userId` — when `userId` is null both fields become null
- The existing `createStorefrontOrderAction` (used by authenticated POS-style flows) must remain unchanged
- `clientReferenceId` (UUID v4, generated in the browser before the first submission attempt) is passed by the client to enable idempotency on network retries
- After successful order creation (non-MP methods), set `paymentStatus: UNPAID`, `lifecycleStatus: OPEN`; redirect client to `/s/[subdomain]/orders/[orderId]`
- Guest checkout yup schema extends the existing `createStorefrontOrderSchema`: make `customerName` and `customerEmail` required (not optional), add the Argentine delivery address fields under `fulfillment.address`

**Order Confirmation and Tracking Page (`/s/[subdomain]/orders/[orderId]`)**
- New route: `app/[locale]/s/[subdomain]/orders/[orderId]/page.tsx`; publicly accessible with no auth — `orderId` in the URL is sufficient
- Server component fetches initial order data via `getStorefrontOrderTrackingAction(orderId)` — a new public (no-auth) action returning: `{ orderId, saleNumber, lifecycleStatus, paymentStatus, fulfillmentType, branchName, items, events, paymentMethod }`; query shaped after `get-order-detail.action.ts` but without auth guard and returning only buyer-relevant fields
- **Payment instructions card** (shown only for non-MP methods, when `paymentStatus = UNPAID`): render at the top of the page; display the `BranchPaymentMethod` fields relevant to the method (alias, CBU, bank, accountHolder, qrImageUrl, aliasMp); include copy-to-clipboard buttons for alias and CBU; include a native Web Share API button on mobile
- **Order summary section**: list items (name, quantity, unit price, line total), fulfillment type, branch name, order total
- **Status timeline section**: render `OrderEvent` records in ascending `createdAt` order using the existing `TimelineCard` component from `features/global/components/timeline/`; map each `OrderEventType` to a human-readable label via i18n keys
- **Live polling**: a client wrapper component polls `getStorefrontOrderTrackingAction(orderId)` every 30 seconds using `setInterval`; displays "Updated X seconds ago" counter; includes a manual "Refresh" button; shows a subtle loading indicator during poll; stops polling when `lifecycleStatus` is `COMPLETED` or `CANCELLED`

**Branch Stock Availability Helper**
- Extract `validateReservableStock` logic from `create-storefront-order.data.ts` into a shared data helper `getAvailableQuantityData(variantId, branchId): Promise<number>`
- This helper is reused in: the branch selector availability check (checkout), and the "Add to Cart" button stock display (product detail page)
- No changes to the existing `create-storefront-order.data.ts` — it calls the extracted helper internally

**i18n**
- Add all new UI strings to both `es` and `en` locale files under namespaces: `storefront.cart`, `storefront.checkout`, `storefront.orderTracking`
- All new server action messages go into constants files (e.g. `features/storefront/orders/constants/messages.ts`) following the existing `ORDER_SUCCESS_MESSAGES` / `ORDER_ERROR_MESSAGES` pattern

## Existing Code to Leverage

**`features/storefront/orders/services/create-storefront-order.service.ts`**
- Idempotency check (via `clientReferenceId`) and retry-on-P2002 logic can be reused as-is
- Only change needed: accept `userId: string | null` instead of `string` for the guest path

**`features/storefront/orders/data/create-storefront-order.data.ts`**
- Full V4 inventory-locking transaction (row lock → reserve → create order/items/events) is reused as-is
- Extract `validateReservableStock` into a standalone `getAvailableQuantityData` helper; the data file calls that helper internally

**`features/storefront/context/storefront-context.tsx`**
- Exact pattern to replicate for `CartContext`: `createContext`, typed provider function, typed `useCart()` hook that throws when used outside provider

**`features/storefront/orders/services/create-mercadopago-order-checkout.service.ts`**
- Preference creation logic (MP SDK `Preference.create()`, idempotency via `findPendingMpOrderPaymentData`) is reused; create a variant or extend it to return `preferenceId` for Bricks instead of `checkoutUrl`

**`features/global/components/timeline/timeline-card.tsx`**
- Use `TimelineCard` directly for the OrderEvent status timeline on the tracking page; each `OrderEvent` becomes one card entry

## Out of Scope

- Product reviews or ratings display
- Product recommendations or related-products upsell
- Coupon or discount codes
- Saved addresses (requires auth + address book schema)
- Order chat between buyer and merchant
- DIGITAL fulfillment type (download links, access token delivery)
- Pre-order or waitlist flow for out-of-stock items (AWAITING_STOCK state)
- Loyalty points or rewards programs
- Multi-currency support or itemized tax line breakdown
- Buyer account registration, login, or session from the storefront
- Admin-side changes to the order panel (handled in a separate sales feature)
