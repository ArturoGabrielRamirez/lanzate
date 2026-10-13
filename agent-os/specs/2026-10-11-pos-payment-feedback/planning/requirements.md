# Spec Requirements: POS Payment Feedback

## Initial Description

The vendor generates a QR in the POS, the customer scans and pays, but the POS gives no confirmation signal. The vendor has to navigate to another screen or check their phone to know if payment arrived. Additionally, for alias/transfer payments there is no way to verify from the POS without leaving it.

Three-part scope:
1. Auto-detection of payment via polling on the QR block
2. "Últimas ventas" drawer in the POS header
3. Extended history showing all payment channels for the current day

## Requirements Discussion

### First Round Questions

This specification was assembled from context already provided by the user. No interactive Q&A round was needed.

### Existing Code to Reference

**Similar Features Identified:**

- Feature: MpDynamicQrBlock — Path: `features/marketplace/components/mp-dynamic-qr-block.tsx`
  Already has `idle | loading | success | error` states and debounced QR generation. Polling and `paid`/`expired` states must be added here.

- Feature: generatePosMpQrAction — Path: `features/marketplace/actions/generate-pos-mp-qr.action.ts`
  Currently returns `{ qrDataUrl }` only. Must also return `preferenceId` (the MP Preference `id` from `preference.create()`).

- Feature: MpPosQrData type — Path: `features/marketplace/types/marketplace.types.ts`
  Interface `{ qrDataUrl: string }` must gain `preferenceId: string`.

- Feature: QrState type — Path: `features/marketplace/types/components.ts`
  Union type must gain `| { status: 'paid'; amount: number }` and `| { status: 'expired' }` variants.

- Feature: PosLastOrders static section — Path: `features/sales/components/pos-last-orders.tsx`
  Existing section shows 3 orders (POS_LAST_ORDERS_COUNT = 3) from all time. Keep as-is. The new drawer is a separate component triggered from the header.

- Feature: usePosLastOrders hook — Path: `features/sales/hooks/use-pos-last-orders.ts`
  Existing hook fetches from `getLastOrdersAction`. New drawer needs a separate hook (`usePosLastOrdersDrawer`) backed by a new action that filters to today and includes payment method.

- Feature: getLastOrdersByStoreData — Path: `features/sales/data/get-last-orders-by-store.data.ts`
  Current query has no date filter and does not join `OrderPayment`. A new data function is needed for the drawer.

- Feature: PosHeader — Path: `features/sales/components/pos-header.tsx`
  New icon button (`ClipboardList`) must be inserted in the right-side `div.flex.items-center.gap-3` section.

- Feature: PosPageContentBody — Path: `features/sales/components/pos-page-content.tsx`
  Drawer open/close state will be managed here or hoisted to the header component via prop/context.

- Feature: Shadcn Sheet — Path: `features/shadcn/components/ui/sheet.tsx`
  Use `Sheet` (desktop) + `Drawer` (mobile) pattern for the últimas ventas panel, consistent with memory rule "sidebar drawers → Dialog desktop / bottom drawer mobile".

- Feature: OrderPayment model — Path: `prisma/schema.prisma` (model `OrderPayment`, lines ~1306–1340)
  Has `method: OrderPaymentMethod`, `mpPreferenceId`, `mpMerchantOrderId`. The MP preference ID stored at checkout can be used for secondary lookup, but the spec's polling uses the preference ID returned at QR generation time, not the stored one.

- Feature: MP Merchant Orders API — external
  `GET /merchant_orders?preference_id={id}` returns a list of orders. Payment confirmed when `paid_amount >= total_amount` on any item in the response.

### Follow-up Questions

None — all details resolved from code inspection and provided context.

## Visual Assets

No visual assets provided.

## Requirements Summary

---

### Part 1: QR Payment Polling (`MpDynamicQrBlock`)

#### Functional Requirements

**User stories:**

- As a vendedor/empleado, after the QR is shown I want the POS to automatically detect when the customer pays so I can see a confirmation without touching anything.
- As a vendedor/empleado, if the QR expires or I change the cart amount, I want the polling to stop and the UI to reflect that clearly.

**Behavior:**

1. When `generatePosMpQrAction` returns successfully, the action must include `preferenceId` in its payload. The component stores this ID in local state.
2. Immediately after entering `success` state with a valid `preferenceId`, start an interval that calls `checkPosMpPaymentAction(storeId, preferenceId)` every 4 seconds.
3. `checkPosMpPaymentAction` is a new `'use server'` action that:
   - Calls the MP Merchant Orders API: `GET /merchant_orders?preference_id={preferenceId}` using the seller's access token (resolved via `resolveSellerCheckoutCredentialsService`, same as in `generatePosMpQrAction`).
   - Checks if any merchant order has `paid_amount >= total_amount`.
   - Returns `{ status: 'paid' | 'pending'; paidAmount?: number }` or an error.
4. On `paid`: cancel the interval, transition state to `{ status: 'paid'; amount: number }`, fire a `toast.success` with message `"¡Pago recibido! $X"` (formatted currency), and render a large green check icon replacing the QR image. Show a "Limpiar carrito" button that fires the existing `handleToolbarAction('void')` pattern — this requires a new optional prop `onClearCart?: () => void` on `MpDynamicQrBlockProps`.
5. On timeout (5 minutes elapsed since polling start): cancel the interval, transition state to `{ status: 'expired' }`, render an inline message "El QR expiró — generá uno nuevo" and a refresh button (same as current `error` state refresh).
6. Cancel the interval and reset state to `idle` when:
   - The `amount` prop changes (cart edited) — existing `useEffect` on `amount` already triggers `generate()`, which should cancel any active poll.
   - The component unmounts (return cleanup in the `useEffect` that starts polling).
7. The polling loop does NOT retry on network errors; errors are silently swallowed and the next tick runs normally. After 3 consecutive errors, transition to `error` state and cancel polling.
8. Poll-in-progress must not block UI — no loading overlay during polling; only the success/expired/error state transitions are visible.

**New action:** `features/marketplace/actions/check-pos-mp-payment.action.ts`
- Signature: `checkPosMpPaymentAction(storeId: string, preferenceId: string): Promise<ServerResponse<{ status: 'paid' | 'pending'; paidAmount: number }>>`
- Uses `requireAuth` + `requireStoreAccessForAction` for auth gate.
- Resolves seller credentials via `resolveSellerCheckoutCredentialsService`.
- Calls `GET /merchant_orders?preference_id={preferenceId}` with the seller's access token.
- Returns `status: 'paid'` and `paidAmount` when any order in the result has `paid_amount >= total_amount`.

**Type changes:**

- `MpPosQrData` (in `features/marketplace/types/marketplace.types.ts`): add `preferenceId: string`.
- `QrState` (in `features/marketplace/types/components.ts`): add `| { status: 'paid'; amount: number }` and `| { status: 'expired' }`.
- `MpDynamicQrBlockProps` (in `features/marketplace/types/components.ts`): add optional `onClearCart?: () => void`.

**Action change:**

- `generatePosMpQrAction`: capture `preference.id` from the MP API response and include it in `formatSuccess` payload. The current code creates the preference but discards its `id` — add `const preferenceId = preference.id` and include in the return.

---

### Part 2: "Últimas ventas" Drawer

#### Functional Requirements

**User stories:**

- As a vendedor/empleado, I want to tap a button in the POS header to open a panel showing today's recent sales so I can verify if a transfer or alias payment went through without leaving the POS.
- As a vendedor/empleado, the panel must be read-only and show me payment method alongside the order total and time so I can quickly identify a transfer.

**Behavior:**

1. New icon button (icon: `ClipboardList`) added to the right side of `PosHeader`, between `PosHeaderIndicators` and the separator `div`. Shows a tooltip "Últimas ventas". Keyboard shortcut not required for V1.
2. Clicking the button opens a Sheet (desktop) / bottom Drawer (mobile) — responsive pattern consistent with project memory rule.
3. The drawer/sheet shows up to 15 orders from the current calendar day for the selected store, ordered by most-recent first.
4. Each row displays: time (not time-ago, exact HH:MM), total (formatted currency), payment method label, payment status badge, lifecycle status badge, and sale number.
5. "Payment method" is sourced from `OrderPayment.method` on the first (or primary) payment record. If an order has no `OrderPayment` row (e.g., UNPAID OPEN order), display "Sin método" or equivalent i18n key.
6. Read-only: rows are not clickable links in V1. No navigation out of POS.
7. No pagination. Static list, maximum 15 rows.
8. A manual "refresh" icon button in the drawer header allows re-fetching. Auto-refresh is not required in V1.
9. Empty state: "No hay ventas hoy" with a neutral icon.
10. Loading state: skeleton rows matching the row layout.

**New components:**

- `features/sales/components/pos-last-orders-drawer.tsx` — the Sheet/Drawer wrapper with its row sub-components.

**New hook:**

- `features/sales/hooks/use-pos-last-orders-drawer.ts`
  - Accepts `storeId: string | null` and an `open: boolean` flag.
  - Fetches only when `open === true` and `storeId` is set.
  - Re-fetches when a manual refresh is triggered.
  - Backed by new action `getPosLastOrdersForDrawerAction`.

**New action:** `features/sales/actions/get-last-orders-for-drawer.action.ts`
- Signature: `getPosLastOrdersForDrawerAction(storeId: string): Promise<ServerResponse<PosLastOrderDrawerRow[]>>`
- Auth-gated with `requireAuth` + `requireStoreAccessForAction`.
- Delegates to new data function.

**New data function:** `features/sales/data/get-last-orders-for-drawer.data.ts`
- Filters `Order` by `storeId` and `createdAt >= start of today (UTC)`.
- Takes up to 15 records, ordered by `createdAt desc`.
- Joins `payments` (`OrderPayment`) selecting `method` from the first payment row per order (the one with the lowest `createdAt` is sufficient for V1).
- Returns `PosLastOrderDrawerRow[]`.

**New type:** `PosLastOrderDrawerRow` (in `features/sales/types/pos.types.ts`)
```
{
  id: string
  saleNumber: number
  total: number
  currency: string
  lifecycleStatus: string
  paymentStatus: string
  paymentMethod: string | null   // OrderPaymentMethod enum value, or null
  createdAt: string              // ISO string
}
```

**Header change:**

- `PosHeader` receives new optional props `onOpenLastOrders?: () => void` (or the open state can be managed inside `PosPageContentBody` and passed down — either pattern is acceptable; spec-writer should choose based on existing prop patterns).
- The drawer open state is managed in `PosPageContentBody` alongside other open-state booleans (`scanOpen`, etc.).

---

### Part 3: Extended History (Day Filter + Payment Method)

This is fulfilled entirely by Part 2's data function. The `getLastOrdersByStoreData` used by the existing static section is unchanged. The new drawer data function is the "extended history" view. No additional scope beyond what Part 2 defines.

---

### Scope Boundaries

**In Scope:**

- Polling loop in `MpDynamicQrBlock` for MP QR payments (4s interval, 5-minute timeout, cancel on amount change or unmount).
- New server action `checkPosMpPaymentAction` calling MP Merchant Orders API.
- Updates to `generatePosMpQrAction` to return `preferenceId`.
- Type extensions: `MpPosQrData`, `QrState`, `MpDynamicQrBlockProps`.
- "Paid" success state in QR block: green check, toast, "Limpiar carrito" button.
- "Expired" state in QR block: inline message + refresh button.
- New "Últimas ventas" icon button in `PosHeader`.
- New `PosLastOrdersDrawer` component (Sheet desktop / Drawer mobile).
- New action, hook, and data function for the drawer with today's filter and payment method.
- New `PosLastOrderDrawerRow` type.

**Out of Scope:**

- WebSockets or Server-Sent Events.
- Push notifications to the vendor's phone.
- MercadoPago account balance synchronization.
- Pagination in the últimas ventas drawer (V1 is a fixed list of 15).
- Auto-refresh of the últimas ventas drawer (manual refresh only in V1).
- Making drawer rows clickable/navigable.
- Keyboard shortcut for the últimas ventas button (V1).
- Polling for non-MP payment methods (transfer/alias confirmation is read from the drawer).

---

### Technical Considerations

**MP Preference ID flow:**
- Currently `preference.id` is discarded in `generatePosMpQrAction`. The MP SDK `Preference.create()` returns the preference object; its `id` field (type `string | undefined`) must be extracted and validated before returning.
- The `MpPosQrData.preferenceId` field is always `string` (non-optional) because polling cannot start without it. The action should throw if the preference has no `id`.

**MP Merchant Orders API call:**
- The seller's access token must be resolved server-side via `resolveSellerCheckoutCredentialsService` on each polling call. This keeps the token off the client.
- The endpoint to call is: `GET https://api.mercadopago.com/merchant_orders?preference_id={id}` with `Authorization: Bearer {accessToken}`.
- The MercadoPago Node SDK (`mercadopago` package) has a `MerchantOrder` client — prefer using it over raw `fetch` for consistency with the rest of the codebase.

**Polling state management:**
- The interval ref (`useRef<ReturnType<typeof setInterval>>`) lives inside `MpDynamicQrBlock` alongside the existing `timerRef` debounce ref.
- The 5-minute timeout is implemented as a second ref tracking `pollStartTime` (a timestamp), checked on each tick. Alternatively, a separate `setTimeout` for 5 minutes can be cleared on payment or unmount.
- When `amount` changes and `generate()` is called again, the new `useEffect([amount, generate])` cleanup already runs — this cleanup must also cancel the polling interval.

**Today filter in the drawer query:**
- "Today" is defined as midnight local time. Because the DB stores UTC, compute `startOfDay` using the server's local timezone or use a UTC-safe floor. For V1, using `new Date()` set to `setHours(0,0,0,0)` is acceptable since the app currently targets Argentine timezone (ARS currency default).
- If a future internationalization requirement demands per-user timezone, this data function will need a `timezone` parameter — note as a future concern.

**Drawer responsiveness:**
- On desktop (lg+): Sheet sliding from the right with fixed width ~360–400px.
- On mobile: bottom Drawer (Vaul) — same components the rest of the app uses.
- Use `useIsMobile` hook (already in `features/global/hooks/use-mobile.ts`) to branch.

**Auth and permissions:**
- Both new actions use `requireAuth` + `requireStoreAccessForAction`. No new permission scopes needed — vendedor and owner both have store access.
- `checkPosMpPaymentAction` is called on a tight loop — it must be cheap. If `resolveSellerCheckoutCredentialsService` is slow (DB query), consider caching the access token in a `useRef` inside the component and only re-resolving on token expiry. This is an optimization concern for the spec-writer.

**Error handling:**
- Polling errors (network failures, MP API 5xx) are silently ignored for up to 3 consecutive failures, then surface as `error` state with "Hubo un error al verificar el pago" and a refresh button.
- `checkPosMpPaymentAction` returns `hasError: true` on failure — the hook/component increments a consecutive error counter.

**i18n keys needed (new):**
- `store.sales.pos.payment.mpQr.paid` — "¡Pago recibido!"
- `store.sales.pos.payment.mpQr.clearCart` — "Limpiar carrito"
- `store.sales.pos.payment.mpQr.expired` — "El QR expiró — generá uno nuevo"
- `store.sales.pos.lastOrdersDrawer.title` — "Últimas ventas"
- `store.sales.pos.lastOrdersDrawer.refresh` — "Actualizar"
- `store.sales.pos.lastOrdersDrawer.empty` — "No hay ventas hoy"
- `store.sales.pos.lastOrdersDrawer.noMethod` — "Sin método"
- `store.sales.pos.lastOrdersDrawer.openButton` — tooltip for the header icon button

**Open Questions for Spec-Writer:**

1. Should `onClearCart` in `MpDynamicQrBlockProps` be a required or optional prop? `MpDynamicQrBlock` is embedded in `PosCheckoutFooter` or similar — confirm the exact render site to verify whether `handleToolbarAction('void')` is accessible via a prop or requires a context.
2. The "Limpiar carrito" button after payment: should it also close the checkout drawer if one is open, or only clear the cart? Clarify with the POS flow.
3. Should the `PosLastOrdersDrawer` replace the existing static `PosLastOrders` section on mobile (where the bottom section is hidden with `hidden lg:flex`) or is the drawer the only entry point on mobile as well?
4. "Today" boundary: confirm whether orders placed just after midnight (e.g., a night shift) should appear. The current spec says "current calendar day" — verify with the owner.
