# Specification: POS Payment Feedback

## Goal

Add automatic MercadoPago payment detection to the QR block via polling, and a new "Últimas ventas" drawer in the POS header that shows today's sales with payment method — so vendors can confirm any payment channel without leaving the POS screen.

## User Stories

- As a vendedor/empleado, after showing a QR I want the POS to automatically detect payment and show a green confirmation so I don't have to navigate away.
- As a vendedor/empleado, I want to open a drawer from the POS header to see today's sales with their payment method so I can verify a transfer or alias payment arrived.

## Specific Requirements

**Part 1 — `generatePosMpQrAction` returns `preferenceId`**
- Extract `preference.id` from the MP SDK `Preference.create()` response and include it in the `formatSuccess` payload.
- Throw if `preference.id` is absent (MP returned no id).
- Add `preferenceId: string` (non-optional) to `MpPosQrData` in `features/marketplace/types/marketplace.types.ts`.

**Part 2 — New `checkPosMpPaymentAction`**
- File: `features/marketplace/actions/check-pos-mp-payment.action.ts`.
- Signature: `checkPosMpPaymentAction(storeId: string, preferenceId: string): Promise<ServerResponse<{ status: 'paid' | 'pending'; paidAmount: number }>>`.
- Auth-gated with `requireAuth` + `requireStoreAccessForAction`.
- Resolves seller credentials via `resolveSellerCheckoutCredentialsService` (amount can be 0 — credentials are needed for the access token only).
- Calls `GET /merchant_orders?preference_id={preferenceId}` via MP SDK `MerchantOrder` client using the seller's access token.
- Returns `status: 'paid'` with `paidAmount` when any merchant order in the response has `paid_amount >= total_amount`. Returns `status: 'pending'` otherwise.
- Returns `hasError: true` on any exception; the caller increments a consecutive error counter.

**Part 3 — Type changes for QR states and props**
- `QrState` in `features/marketplace/types/components.ts`: add `| { status: 'paid'; amount: number }` and `| { status: 'expired' }`.
- `MpDynamicQrBlockProps` in same file: add `onClearCart?: () => void`.
- `PosHeaderProps` in `features/sales/types/`: add `onOpenLastOrders?: () => void`.

**Part 4 — Polling in `MpDynamicQrBlock`**
- After entering `success` state, store `preferenceId` in local state and start a `setInterval` (via `useRef<ReturnType<typeof setInterval>>`) at 4000ms.
- On each tick, call `checkPosMpPaymentAction`. Silently swallow errors but track consecutive error count in a `useRef`; after 3 consecutive errors transition to `error` state and cancel polling.
- Track `pollStartTime` via `useRef`; if 5 minutes elapsed since polling started, cancel the interval and transition to `{ status: 'expired' }`.
- On `paid`: cancel interval, set state to `{ status: 'paid'; amount: paidAmount }`, fire `toast.success` with formatted currency message.
- Cancel interval and reset to `idle` in the cleanup of the `useEffect` that depends on `amount` — this covers both unmount and cart-amount changes.
- `paid` state renders: large green check icon, "¡Pago recibido! $X" message, and a "Limpiar carrito" button that calls `onClearCart?.()`.
- `expired` state renders: inline message "El QR expiró — generá uno nuevo" and refresh button (same pattern as current `error` state).
- Polling never shows a loading overlay; only state transitions are visible.

**Part 5 — Thread `onClearCart` through checkout form components**
- `MpDynamicQrBlock` is rendered in `checkout-single-step.tsx`; add `onClearCart` prop to `CheckoutSingleStepProps` and pass it through.
- Thread the prop up: `PosCheckoutFormContent` → `PosCheckoutFormDialog` → `PosPageContentBody`.
- In `PosPageContentBody`, pass `onClearCart={() => { setCartItems([]); toast(t('cartCleared')) }}` — the same logic as `handleToolbarAction('void')`.

**Part 6 — "Últimas ventas" drawer data layer**
- New data function `features/sales/data/get-last-orders-for-drawer.data.ts`: queries `Order` where `storeId` matches and `createdAt >= midnight today (UTC, setHours(0,0,0,0))`, joins `payments` (select `method` from the first payment record by `createdAt asc`), ordered by `createdAt desc`, limit 15.
- Returns `PosLastOrderDrawerRow[]`. When no `OrderPayment` row exists, `paymentMethod` is `null`.
- New type `PosLastOrderDrawerRow` in `features/sales/types/pos.types.ts`: `{ id, saleNumber, total, currency, lifecycleStatus, paymentStatus, paymentMethod: string | null, createdAt: string }`.
- New action `features/sales/actions/get-last-orders-for-drawer.action.ts`: auth-gated, delegates to the data function.
- New hook `features/sales/hooks/use-pos-last-orders-drawer.ts`: accepts `(storeId: string | null, open: boolean)`. Fetches on mount when `open === true` and `storeId` is set. Exposes `{ orders, isPending, refresh }`.

**Part 7 — `PosLastOrdersDrawer` component**
- File: `features/sales/components/pos-last-orders-drawer.tsx`.
- Responsive: desktop renders a `Sheet` (right-side, ~384px width); mobile renders a bottom `Drawer` — use `hidden md:block` / `block md:hidden` pattern, same as `NotificationBell`.
- Drawer header: title "Últimas ventas" + refresh `Button` (icon `RefreshCw`, tooltip i18n key `lastOrdersDrawer.refresh`).
- Each row displays: time exact `HH:MM` (not relative), total formatted currency, payment method label (use existing `orders.paymentMethods` keys if available; fallback to `lastOrdersDrawer.noMethod` i18n key when `null`), `PaymentBadge` (reuse from `pos-last-orders.tsx`), `LifecycleBadge` (reuse from `pos-last-orders.tsx`), sale number `#0001`.
- Rows are NOT clickable (read-only in V1).
- Empty state: centered icon + "No hay ventas hoy".
- Loading state: skeleton rows matching the row layout (reuse `OrderRowSkeleton` pattern from `pos-last-orders.tsx`).

**Part 8 — Header button and state wiring**
- In `pos-header.tsx`: add a `Button` with `icon-sm` variant, icon `ClipboardList`, `tooltip` from i18n key `lastOrdersDrawer.openButton`, calls `onOpenLastOrders?.()`. Place it before the existing separator `div` in the right-side flex container.
- In `pos-page-content.tsx` (`PosPageContentBody`): add `const [lastOrdersOpen, setLastOrdersOpen] = useState(false)`. Pass `onOpenLastOrders={() => setLastOrdersOpen(true)}` to `PosHeader`. Render `<PosLastOrdersDrawer>` at the bottom of the outer `div` alongside `PosCheckoutFormDialog` and `ConfirmDialog`.

## Visual Design

No visual assets provided.

## Existing Code to Leverage

**`MpDynamicQrBlock` — `features/marketplace/components/mp-dynamic-qr-block.tsx`**
- Already has `idle | loading | success | error` states, `generate()` callback, and `timerRef` debounce ref pattern.
- Add `pollIntervalRef` and `pollStartTimeRef` as additional `useRef`s alongside existing `timerRef`.
- The `useEffect([amount, generate])` cleanup already cancels the debounce timer — extend it to also cancel the poll interval.

**`NotificationBell` — `features/global/components/notification-bell/notification-bell.tsx`**
- Demonstrates the `hidden md:block` / `block md:hidden` pattern for Popover-desktop / Drawer-mobile responsiveness.
- `PosLastOrdersDrawer` should follow this exact pattern using `Sheet` (desktop) and `Drawer` (mobile) instead of Popover.

**`PosLastOrders` + `usePosLastOrders` — `features/sales/components/pos-last-orders.tsx` + hook**
- Reuse `LifecycleBadge`, `PaymentBadge`, `OrderRowSkeleton`, and `formatCurrency` helpers verbatim in the new drawer component.
- The hook pattern (`useEffect` on `storeId`, `useTransition`, `setLastOrders`) is the template for `usePosLastOrdersDrawer` — add `open` guard and `refresh` trigger.

**`getLastOrdersByStoreData` — `features/sales/data/get-last-orders-by-store.data.ts`**
- New data function follows same structure but adds `where: { createdAt: { gte: startOfToday } }`, includes `payments: { orderBy: { createdAt: 'asc' }, take: 1, select: { method: true } }`, and omits `customerName`/`itemCount` (not needed in drawer V1).

**`resolveSellerCheckoutCredentialsService` — called in `generatePosMpQrAction`**
- Reuse the same call pattern in `checkPosMpPaymentAction` to resolve the seller's access token server-side. Pass a dummy `orderTotal` of `0` since the fee is not used here.

## Out of Scope

- WebSockets or Server-Sent Events for real-time payment detection.
- Push notifications to the vendor's phone or device.
- MercadoPago account balance synchronization.
- Pagination in the últimas ventas drawer (V1 is a fixed list of 15).
- Auto-refresh of the últimas ventas drawer (manual refresh only).
- Making drawer rows clickable or navigating to order detail.
- Keyboard shortcut for the últimas ventas button.
- Polling for non-MP payment methods (transfer/alias confirmation is read-only via the drawer).
- Per-store timezone for "today" boundary (V1 uses server midnight UTC; note as a known limitation).
- Caching the seller's access token across polling ticks (optimization deferred post-V1).
