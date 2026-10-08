# Task Breakdown: Buyer Storefront Sprint 3

## Overview
Total Task Groups: 9
Covers: Cart context + localStorage, cart drawer UI, Add to Cart on PDP, guest order creation, MercadoPago Bricks, checkout page, order confirmation + tracking page, and i18n.

---

## Task List

### Foundation

#### Task Group 1: Shared Data Helper, Cart Types, Constants, and Messages
**Dependencies:** None

- [x] 1.0 Complete the foundation layer
  - [x] 1.1 Write 3 focused tests for `getAvailableQuantityData`
    - Test: returns correct available count when inventory exists and no reservations
    - Test: returns 0 when all inventory is reserved
    - Test: returns full quantity when product does not track inventory
  - [x] 1.2 Extract `getAvailableQuantityData` into a standalone data helper
    - Create `features/storefront/orders/data/get-available-quantity.data.ts`
    - Signature: `getAvailableQuantityData(variantId: string, branchId: string): Promise<number>`
    - Extract `validateReservableStock` logic from `create-storefront-order.data.ts`; the data file must call this helper internally so existing behavior is unchanged
    - Reuse `sumActiveReservedQuantity` and the row-lock pattern already present in `create-storefront-order.data.ts`
    - No changes to `create-storefront-order.data.ts` externally — wire the helper in but keep the same call contract
  - [x] 1.3 Create cart types file
    - Create `features/storefront/types/cart.types.ts`
    - Types to define: `CartItem` (`variantId`, `productId`, `quantity`, `unitPrice`, `productName`, `imageUrl`), `CartState` (`items: CartItem[]`, `selectedBranchId: string | null`, `selectedFulfillmentType: 'PICKUP' | 'DELIVERY' | null`), `CartContextValue` (cart state + all mutation functions + `isOpen: boolean`, `openCart()`, `closeCart()`)
    - Prop types for `CartContextProviderProps` go here as well; never inline
  - [x] 1.4 Create cart constants file
    - Create `features/storefront/constants/cart.constants.ts`
    - Export `CART_STORAGE_KEY_PREFIX = 'sf_cart_'` and `CART_MAX_QUANTITY = 99`
    - Add export to `features/storefront/constants/index.ts`
  - [x] 1.5 Create guest order messages constants
    - Create `features/storefront/orders/constants/guest-order.messages.ts`
    - Follow the pattern of `features/sales/constants/messages.ts` (`ORDER_SUCCESS_MESSAGES` / `ORDER_ERROR_MESSAGES`)
    - Keys: `GUEST_ORDER_CREATED`, `GUEST_ORDER_FAILED`, `INSUFFICIENT_STOCK`, `INVALID_BRANCH`, `MP_PREFERENCE_FAILED`, `BRANCH_NOT_FOUND`
  - [x] 1.6 Ensure foundation tests pass
    - Run only the 3 tests written in 1.1
    - Verify the extracted helper returns the same values the old inline logic did

**Acceptance Criteria:**
- The 3 tests written in 1.1 pass
- `getAvailableQuantityData` is callable independently; `create-storefront-order.data.ts` behavior is unchanged
- `cart.types.ts` exports all required types; no prop types defined inline in component files
- Constants and messages files follow existing project patterns

---

### Cart State

#### Task Group 2: Cart Context and localStorage Hook
**Dependencies:** Task Group 1

- [x] 2.0 Complete cart context and state
  - [x] 2.1 Write 4 focused tests for cart mutations
    - Test: `addItem` inserts a new line when variant is not already in cart
    - Test: `addItem` increments `quantity` when variant already exists instead of duplicating the line
    - Test: `updateQuantity` sets the quantity correctly and clamps to `CART_MAX_QUANTITY`
    - Test: `removeItem` removes the matching line and leaves others intact
  - [x] 2.2 Create `useCartStorage` hook
    - Create `features/storefront/hooks/use-cart-storage.ts`
    - Reads initial state from `localStorage` under key `${CART_STORAGE_KEY_PREFIX}${storeId}` on mount
    - Implements mutations: `addItem`, `removeItem`, `updateQuantity`, `clearCart`, `setBranch`, `setFulfillmentType`
    - Each mutation writes updated state back to `localStorage` synchronously
    - Handles missing `localStorage` gracefully (SSR guard: only read/write in `typeof window !== 'undefined'`)
  - [x] 2.3 Create `CartContext` and `CartContextProvider`
    - Create `features/storefront/context/cart-context.tsx`
    - Follow the exact same pattern as `features/storefront/context/storefront-context.tsx`: `createContext`, typed provider function, typed `useCart()` hook that throws when used outside the provider
    - Provider wraps `useCartStorage` and also manages `isOpen` / `openCart()` / `closeCart()` for the drawer
    - `addItem` mutation calls `openCart()` automatically after adding
  - [x] 2.4 Add `CartContextProvider` to the storefront layout
    - Edit `app/[locale]/s/[subdomain]/layout.tsx`
    - Wrap `{children}` with `<CartContextProvider storeId={store.id}>` alongside the existing `StorefrontContextProvider`
    - `storeId` is already available from the `getStorePublicData` call in that layout
  - [x] 2.5 Ensure cart state tests pass
    - Run only the 4 tests written in 2.1
    - Verify that adding the same variant twice never produces duplicate lines

**Acceptance Criteria:**
- The 4 tests written in 2.1 pass
- Cart mutations update `localStorage` on every call
- `useCart()` throws a clear error when used outside `CartContextProvider`
- Layout wraps children with `CartContextProvider` without breaking existing `StorefrontContextProvider`

---

### Cart UI

#### Task Group 3: Cart Drawer and Header Button
**Dependencies:** Task Group 2

- [x] 3.0 Complete cart UI layer
  - [x] 3.1 Create `CartDrawer` component
    - Create `features/storefront/components/cart-drawer.tsx` as a `"use client"` component
    - Use shadcn/ui `Sheet` (`side="right"`) as the container; open state driven by `useCart().isOpen` / `closeCart()`
    - Render line items: product image (`next/image`), product name, unit price, quantity stepper (+/– buttons using shadcn/ui `Button`), remove button, line total
    - Show order subtotal at the bottom computed from `items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)`
    - Show a "Go to Checkout" `<Link>` styled as a primary `Button` pointing to `/s/[subdomain]/checkout`; use `useStorefront()` to get `store.subdomain`
    - When `items.length === 0`, show an empty-cart illustration or placeholder message using i18n key `storefront.cart.empty`
    - Prop types defined in `features/storefront/types/cart.types.ts`; no inline interfaces
  - [x] 3.2 Create `CartHeaderButton` client component
    - Create `features/storefront/components/cart-header-button.tsx` as a `"use client"` component
    - Renders a shopping cart icon button (use lucide-react `ShoppingCart`) with a shadcn/ui `Badge` showing `useCart().items.reduce((n, i) => n + i.quantity, 0)` — hidden when count is 0
    - On click: calls `useCart().openCart()`
    - Prop types defined in `features/storefront/types/cart.types.ts`
  - [x] 3.3 Integrate `CartHeaderButton` into `StorefrontHeader`
    - Edit `features/storefront/components/storefront-header.tsx`
    - `StorefrontHeader` is a server component — do NOT add `"use client"` to it
    - Import `CartHeaderButton` as a client leaf and render it inside the header's right-side slot
    - Mount `CartDrawer` here as well so it is always in the DOM when the header is present
  - [x] 3.4 Verify cart drawer renders and is accessible
    - Manual check: add a product to cart → drawer opens from the right, shows line item, subtotal updates, stepper works, empty state appears after removing all items

**Acceptance Criteria:**
- Cart drawer opens when `addItem` is called and when the header button is clicked
- Item count badge shows total quantity (not number of distinct lines)
- `StorefrontHeader` remains a server component; only `CartHeaderButton` and `CartDrawer` are client components
- Quantity stepper clamps at `CART_MAX_QUANTITY`; remove button eliminates the line

---

### Product Detail Page

#### Task Group 4: Add to Cart Integration on Product Detail Page
**Dependencies:** Task Groups 1, 2

- [x] 4.0 Complete Add to Cart integration
  - [x] 4.1 Create `getVariantAvailabilityAction`
    - Create `features/storefront/orders/actions/get-variant-availability.action.ts`
    - Public action — no `requireAuth`; wrapped with `actionWrapper`
    - Input: `{ variantId: string; branchId: string }`; validate with a small yup schema
    - Calls `getAvailableQuantityData(variantId, branchId)` (from Task Group 1)
    - Returns `{ available: number }`
    - This action exists to avoid ISR staleness for stock display on the PDP; it is called client-side on variant selection
  - [x] 4.2 Create `AddToCartButton` client component
    - Create `features/storefront/components/add-to-cart-button.tsx` as a `"use client"` component
    - Props (defined in `features/storefront/types/cart.types.ts`): `variant` (variantId, productId, unitPrice, productName, imageUrl), `branchId: string | null`, `storeId: string`
    - On mount (and when `variant` changes): call `getVariantAvailabilityAction` to get available stock; show a "No stock" badge and disable the button when `available <= 0`
    - While availability is loading (initial call): show button as disabled with a spinner
    - On click (when a variant is selected and stock is available): call `useCart().addItem(...)` with variant data and `unitPrice` snapshotted at add-time; the cart context automatically opens the drawer
    - Button is also disabled when no variant is selected (parent passes `null` as `variant`)
    - Use `useTransition` for the availability fetch to avoid blocking the UI
  - [x] 4.3 Integrate `AddToCartButton` into the product detail page
    - Edit `app/[locale]/s/[subdomain]/products/[slug]/page.tsx` (server component shell)
    - Wrap `ProductVariantSection` with or extend it to include `AddToCartButton` as a client leaf below the variant selector
    - The server component passes `storeId` and the default or first-available `branchId` (from `StorefrontContext`) down to `AddToCartButton`
    - Do not convert `ProductVariantSection` itself to a client component if it is currently a server component; compose instead

**Acceptance Criteria:**
- Selecting a variant with stock enables the Add to Cart button
- Selecting a zero-stock variant disables the button and shows a badge
- Adding to cart opens the cart drawer with the correct line item
- Adding the same variant twice increments quantity, not line count

---

### Backend / Server Actions

#### Task Group 5: Guest Order Creation, Branch Availability, MP Bricks Preference, and Order Tracking Actions
**Dependencies:** Task Group 1

- [x] 5.0 Complete all server actions for the purchase flow
  - [x] 5.1 Write 4 focused tests for the new server actions (mocked Prisma)
    - Test: `createGuestStorefrontOrderAction` creates an order where `customerUserId` is null when no userId is passed
    - Test: `getStorefrontBranchesAction` returns only branches where no cart item exceeds available stock
    - Test: `getStorefrontOrderTrackingAction` returns public order data without requiring auth
    - Test: `createMpBricksPreferenceAction` returns `preferenceId` (not `checkoutUrl`)
  - [x] 5.2 Extend checkout yup schema for guest checkout
    - Create `features/storefront/orders/schemas/checkout-guest-order.schema.ts`
    - Extend `createStorefrontOrderSchema` with: `customerName` and `customerEmail` as `required()` (not optional); delivery address sub-schema under `fulfillment.address` with Argentine fields: `street` (required), `number` (required), `floor` (optional), `barrio` (optional), `entreCalles` (optional), `city` (required), `province` (required), `postalCode` (required), `deliveryNotes` (optional)
    - Fulfillment types restricted to `'PICKUP' | 'DELIVERY'` (remove `'DIGITAL'` for this schema)
    - Export `CheckoutGuestOrderSchemaType` inferred type
  - [x] 5.3 Adapt `createStorefrontOrderService` to accept guest (null) userId
    - Edit `features/storefront/orders/services/create-storefront-order.service.ts`
    - Change `userId: string` parameter to `userId: string | null`
    - Pass `userId` through to `createStorefrontOrderData`; data layer already writes `customerUserId: userId` and `createdByUserId: null`
    - Existing `createStorefrontOrderAction` (authenticated POS flow) must remain unchanged — it still calls `requireAuth` and passes `dbUser.id`
  - [x] 5.4 Create `createGuestStorefrontOrderAction`
    - Create `features/storefront/orders/actions/create-guest-storefront-order.action.ts`
    - `"use server"` directive; wrapped with `actionWrapper`; NO `requireAuth` call
    - Validate input with `checkoutGuestOrderSchema` (from 5.2)
    - Call `createStorefrontOrderService(null, input)` (userId = null)
    - On success return `formatSuccess(GUEST_ORDER_CREATED, result)` where `result` contains `orderId`
    - `clientReferenceId` (UUID v4, generated client-side) passed in input for idempotency; service already handles retry-on-P2002
  - [x] 5.5 Create `getStorefrontBranchesAction`
    - Create `features/storefront/orders/actions/get-storefront-branches.action.ts`
    - Public action — no `requireAuth`; wrapped with `actionWrapper`
    - Input: `{ storeId: string; cartItems: Array<{ variantId: string; quantity: number }> }`; validate with yup
    - Query all branches for the store; for each branch and each cart item call `getAvailableQuantityData(variantId, branchId)` and compare to `item.quantity`
    - Return array of `{ branchId, name, fulfillmentTypes, disabled: boolean, disabledReason?: string }` — `disabled` when any item exceeds available stock at that branch
  - [x] 5.6 Create `createMpBricksPreferenceAction`
    - Create `features/storefront/orders/actions/create-mp-bricks-preference.action.ts`
    - `"use server"` directive; wrapped with `actionWrapper`; NO `requireAuth` (guest order)
    - Input: `{ orderId: string }`
    - Reuse `findOrderForCheckoutData` and `findPendingMpOrderPaymentData` for idempotency
    - Create MP preference via `new Preference(getMercadoPagoConfig()).create({...})` — same payload as existing service
    - Return `{ preferenceId: string; orderPaymentId: string }` (NOT `checkoutUrl`) for use by MP Bricks widget
    - Persist `mpPreferenceId` and `orderPaymentId` via `createMpOrderPaymentData` (reuse existing data function)
  - [x] 5.7 Create `getStorefrontOrderTrackingAction`
    - Create `features/storefront/orders/actions/get-storefront-order-tracking.action.ts`
    - `"use server"` directive; wrapped with `actionWrapper`; NO `requireAuth`
    - Input: `{ orderId: string }`; validate with yup
    - Query: `prisma.order.findUnique` with `orderId`; include `orderFulfillment`, `orderItems`, `orderEvents` (ascending `createdAt`), `branch` (name), and the related `BranchPaymentMethod` (for payment instructions)
    - Return only buyer-relevant fields: `{ orderId, saleNumber, lifecycleStatus, paymentStatus, fulfillmentType, branchName, items, events, paymentMethod }` — no internal IDs or admin-only fields
    - `paymentMethod` includes: `type`, `label`, `alias`, `cbu`, `bank`, `accountHolder`, `qrImageUrl`, `aliasMp` — only when `paymentStatus` is `UNPAID` and type is not `MERCADOPAGO`
  - [x] 5.8 Ensure server action tests pass
    - Run only the 4 tests written in 5.1

**Acceptance Criteria:**
- The 4 tests written in 5.1 pass
- Guest order action creates order with `customerUserId = null` and `createdByUserId = null`
- Existing `createStorefrontOrderAction` (authenticated) remains unchanged
- `getStorefrontBranchesAction` disables branches with insufficient stock
- MP Bricks preference action returns `preferenceId`; existing MP webhook handler (`app/api/mercadopago/webhooks/orders/route.ts`) requires no changes

---

### Checkout UI

#### Task Group 6: Checkout Page
**Dependencies:** Task Groups 1, 2, 5

- [x] 6.0 Complete checkout page
  - [x] 6.1 Create checkout page route (server component shell)
    - Create `app/[locale]/s/[subdomain]/checkout/page.tsx`
    - Server component; fetches initial branch list via `getStorefrontBranchesAction` using `storeId` from `StorefrontContext`
    - Passes data down to `CheckoutForm`; no auth needed
  - [x] 6.2 Create `CheckoutForm` client component
    - Create `features/storefront/components/checkout-form.tsx` as `"use client"`
    - Uses `react-hook-form` + `yupResolver(checkoutGuestOrderSchema)` for full form validation before any server action is called
    - Form is organized in four ordered sections rendered top-to-bottom (see 6.3–6.6)
    - On non-MP submission: call `createGuestStorefrontOrderAction` → on success redirect to `/s/[subdomain]/orders/[orderId]` via `router.push`
    - Uses `useTransition` for the submission; shows loading state on the submit button
    - Client-side UUID (`crypto.randomUUID()`) generated once on mount and stored in a ref as `clientReferenceId` for idempotency
    - Prop types defined in `features/storefront/types/cart.types.ts` (or a dedicated `checkout.types.ts`)
  - [x] 6.3 Section 1 — Customer info
    - Fields: name (required), email (required), phone (optional)
    - Use shadcn/ui `Input` and `Label`; validation errors displayed inline below each field
    - i18n labels from `storefront.checkout.customerInfo.*`
  - [x] 6.4 Section 2 — Branch + Fulfillment selector
    - Render branches as shadcn/ui `Card` list using the pre-fetched branch data passed from the page
    - Disabled branches show a shadcn/ui `Tooltip` explaining the stock reason (from `disabledReason`)
    - Below the branch selector: fulfillment type radio group (PICKUP / DELIVERY only); filter options to what the selected branch supports (`branch.fulfillmentTypes`)
    - On branch change: reset selected fulfillment type
  - [x] 6.5 Section 3 — Delivery address (conditional)
    - Render only when `fulfillmentType === 'DELIVERY'`
    - Fields: street + number (required), floor/apt (optional), barrio (optional), entre calles (optional), city (required), province (required), postal code (required), delivery notes (optional)
    - Use shadcn/ui `Input` and `Label`; all optional fields labeled as such
    - i18n labels from `storefront.checkout.deliveryAddress.*`
  - [x] 6.6 Section 4 — Payment method picker
    - Fetch `BranchPaymentMethod` records where `branchId = selectedBranchId`, `showInStorefront = true`, `isEnabled = true` via a new `getStorefrontPaymentMethodsAction`
    - Create `features/storefront/orders/actions/get-storefront-payment-methods.action.ts` — public action, returns array of `{ id, type, label, surchargeType, surchargeValue }`
    - Display each method as a selectable card; show surcharge if applicable
    - When `MERCADOPAGO` is selected: render `MpBricksWidget` (see 6.7)
    - For all other methods: show a "Place Order" `Button` that triggers `createGuestStorefrontOrderAction`
  - [x] 6.7 Create `MpBricksWidget` client component
    - Create `features/storefront/components/mp-bricks-widget.tsx` as `"use client"`
    - Dynamically import `@mercadopago/sdk-react` only when this component mounts (use `next/dynamic` or a dynamic import inside a `useEffect`) to avoid loading the MP SDK on every checkout page view
    - On mount: call `createGuestStorefrontOrderAction` to create the UNPAID order (if not yet created), then call `createMpBricksPreferenceAction(orderId)` to get `preferenceId`
    - Pass `preferenceId` to `<Payment />` Bricks component from `@mercadopago/sdk-react`
    - On Bricks `onSubmit` success callback: redirect to `/s/[subdomain]/orders/[orderId]`
    - Show a loading skeleton while preference is being fetched
  - [x] 6.8 Order summary sidebar
    - Create `features/storefront/components/checkout-order-summary.tsx` as `"use client"` (reads `useCart()`)
    - Always visible alongside the form (sticky on desktop, above form on mobile)
    - Shows: cart items (name, quantity, unit price, line total), subtotal, surcharge for selected payment method (computed client-side from `surchargeType` + `surchargeValue`), grand total
    - Use shadcn/ui `Card`, `Separator`

**Acceptance Criteria:**
- Form validates with yup before any server call; all required fields enforced
- Branch cards are disabled with tooltip when stock is insufficient
- Delivery address section appears/disappears based on fulfillment type selection
- MP Bricks SDK loads lazily only when MERCADOPAGO method is selected
- Non-MP flow: order created → redirect to tracking page
- MP flow: order created → preference fetched → Bricks widget rendered → on success redirect to tracking page

---

### Order Tracking UI

#### Task Group 7: Order Confirmation and Tracking Page
**Dependencies:** Task Group 5

- [x] 7.0 Complete order tracking page
  - [x] 7.1 Create order tracking page route (server component shell)
    - Create `app/[locale]/s/[subdomain]/orders/[orderId]/page.tsx`
    - Server component; publicly accessible — no auth middleware
    - Fetches initial order data via `getStorefrontOrderTrackingAction(orderId)` at render time
    - If order not found: show a friendly "Order not found" message (use shadcn/ui `Card`)
    - Passes data to `OrderTrackingClient` (polling wrapper) and `PaymentInstructionsCard`
  - [x] 7.2 Create `PaymentInstructionsCard` component
    - Create `features/storefront/components/payment-instructions-card.tsx` as `"use client"`
    - Rendered only when `paymentStatus === 'UNPAID'` and `paymentMethod.type !== 'MERCADOPAGO'`
    - Positioned prominently at the top of the page (before order summary)
    - Displays: label, bank name, account holder, CBU, alias, `qrImageUrl` (as `<Image>`), aliasMp — whichever fields are populated
    - "Copy alias" and "Copy CBU" clipboard buttons using `navigator.clipboard.writeText()`; show brief "Copied!" feedback via shadcn/ui `Toast`
    - "Share instructions" button: calls `navigator.share()` when available (mobile); hides button when `navigator.share` is undefined
    - Prop types in `features/storefront/types/` (new `tracking.types.ts` or added to existing)
  - [x] 7.3 Create `OrderSummarySection` component
    - Create `features/storefront/components/order-summary-section.tsx` as a server component (receives data as props)
    - Shows: order number (`saleNumber`), branch name, fulfillment type, item list (name, quantity, unit price, line total), order total
    - Uses shadcn/ui `Card`, `Separator`, `Badge`
  - [x] 7.4 Create `OrderStatusTimeline` component
    - Create `features/storefront/components/order-status-timeline.tsx`
    - Renders `OrderEvent` records in ascending `createdAt` order
    - Reuses `features/global/components/timeline/timeline-card.tsx` — each `OrderEvent` becomes one `TimelineCard` entry
    - Map each `OrderEventType` to a human-readable i18n label from `storefront.orderTracking.events.*`
  - [x] 7.5 Create `OrderTrackingClient` polling wrapper
    - Create `features/storefront/components/order-tracking-client.tsx` as `"use client"`
    - Accepts initial order data as props; stores in local state
    - Sets up a `setInterval` (30 seconds) inside a `useEffect` that calls `getStorefrontOrderTrackingAction(orderId)` and merges updated data into state
    - Stops polling when `lifecycleStatus` is `'COMPLETED'` or `'CANCELLED'` (clear the interval)
    - Shows "Updated X seconds ago" counter (increment via a separate 1-second `setInterval`)
    - Shows a "Refresh" button that triggers an immediate poll and resets the counter
    - Shows a subtle loading indicator (shadcn/ui `Skeleton` or spinner) during active poll fetch
    - Renders `PaymentInstructionsCard`, `OrderSummarySection`, `OrderStatusTimeline` with the latest data

**Acceptance Criteria:**
- Page is publicly accessible with only `orderId` in the URL
- Payment instructions card is visible only for non-MP, UNPAID orders
- Copy and share buttons work on compatible browsers/devices
- Status timeline renders events in chronological order using `TimelineCard`
- Polling runs every 30 seconds; stops automatically on terminal statuses
- "Refresh" button triggers an immediate refetch

---

### i18n

#### Task Group 8: Locale Strings
**Dependencies:** Task Groups 3, 4, 6, 7

- [x] 8.0 Add all new i18n strings to both locale files
  - [x] 8.1 Add `storefront.cart` namespace
    - Keys: `empty` (empty cart message), `title`, `checkout` (CTA button), `remove`, `quantity`, `subtotal`, `itemCount` (singular/plural)
    - Add to both `es` and `en` locale files following the existing namespace structure
  - [x] 8.2 Add `storefront.checkout` namespace
    - Sub-namespaces: `customerInfo.*` (name, email, phone labels + required markers), `branch.*` (section title, disabled tooltip), `fulfillment.*` (pickup, delivery labels), `deliveryAddress.*` (all 8 field labels, optional markers), `payment.*` (section title, surcharge label, placeOrder button, loading state), `orderSummary.*` (title, subtotal, total, surcharge)
    - Add to both `es` and `en` locale files
  - [x] 8.3 Add `storefront.orderTracking` namespace
    - Sub-namespaces: `paymentInstructions.*` (title, copy buttons, share button, copied feedback), `orderSummary.*` (order number, branch, fulfillment type), `events.*` (one key per `OrderEventType`: CREATED, PAYMENT_CONFIRMED, IN_PREPARATION, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, COMPLETED, CANCELLED, etc.), `status.*` (updated ago, refresh button)
    - Add to both `es` and `en` locale files

**Acceptance Criteria:**
- No hardcoded user-facing strings in any new component file
- Both `es` and `en` locale files contain all new keys
- All keys consumed via `useTranslations()` in client components or `getTranslations()` in server components

---

### Testing

#### Task Group 9: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–8

- [x] 9.0 Review existing tests and fill critical gaps only
  - [x] 9.1 Review tests from prior task groups
    - Review 3 tests from Task Group 1.1 (getAvailableQuantityData)
    - Review 4 tests from Task Group 2.1 (cart mutations)
    - Review 4 tests from Task Group 5.1 (server actions)
    - Total existing feature tests: 11
  - [x] 9.2 Analyze test coverage gaps for this feature only
    - Focus on critical buyer workflows: add to cart → checkout → order confirmation
    - Do NOT assess overall application coverage
    - Prioritize end-to-end data flows and integration points between layers
  - [x] 9.3 Write up to 10 additional strategic tests to fill identified gaps
    - Suggested candidates (write only those identified as actual gaps):
      - `CheckoutForm` submits correct payload and redirects on non-MP success
      - `CartContextProvider` persists and restores cart from localStorage across re-mounts
      - Branch selector disables a branch when `getStorefrontBranchesAction` returns `disabled: true`
      - Delivery address section appears when DELIVERY is selected and disappears when PICKUP is selected
      - `OrderTrackingClient` stops polling when `lifecycleStatus` is COMPLETED
      - `PaymentInstructionsCard` shows copy buttons only when CBU/alias fields are populated
      - `createMpBricksPreferenceAction` returns cached `preferenceId` on second call (idempotency)
      - `checkoutGuestOrderSchema` rejects submission when `customerEmail` is missing
    - Limit to 10 new tests maximum; skip any that are non-critical for the core buyer flow
  - [x] 9.4 Run all feature-specific tests
    - Run ONLY tests related to this spec (groups 1.1, 2.1, 5.1, and 9.3)
    - Expected total: approximately 11–21 tests
    - Do NOT run the full application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (11–21 tests total)
- Critical buyer workflows are covered end-to-end
- No more than 10 additional tests added in 9.3
- Testing is focused exclusively on this spec's feature

---

## Execution Order

Recommended implementation sequence:

1. Foundation — shared data helper, cart types, constants, messages (Task Group 1)
2. Cart Context & State — CartContext, useCartStorage, layout integration (Task Group 2)
3. Cart Drawer UI + Header Button (Task Group 3)
4. Add to Cart on PDP — availability action, ProductVariantSection integration (Task Group 4)
5. Server Actions — guest order creation, branch availability, MP Bricks preference, order tracking query (Task Group 5)
6. Checkout Page — form, branch/fulfillment/address/payment sections, MP Bricks widget, order summary (Task Group 6)
7. Order Tracking Page — payment instructions, timeline, live polling (Task Group 7)
8. i18n — add all locale strings for new namespaces (Task Group 8)
9. Test Review & Gap Analysis (Task Group 9)
