# Task Breakdown: POS Payment Feedback

## Overview

Total Tasks: 4 groups, 29 sub-tasks

Two independently deliverable parts:
- **Part 1 — QR Polling**: Auto-detect MercadoPago payment in the QR block and show paid/expired feedback.
- **Part 2 — Últimas ventas Drawer**: Show today's sales with payment method in a Sheet/Drawer triggered from the POS header.

Part 1 must be completed before Part 2.

---

## Task List

### Part 1 — QR Payment Polling

#### Task Group 1: Marketplace Types, Actions & i18n
**Dependencies:** None

- [ ] 1.0 Complete marketplace types, actions, and i18n keys for QR polling
  - [ ] 1.1 Write 2–4 focused tests for `checkPosMpPaymentAction`
    - Test: returns `status: 'paid'` with `paidAmount` when any merchant order has `paid_amount >= total_amount`
    - Test: returns `status: 'pending'` when no order meets the threshold
    - Test: returns `hasError: true` on MP API exception (does not throw)
    - Test: is auth-gated (unauthenticated call returns `hasError: true`)
    - Place under `__tests__/features/marketplace/actions/check-pos-mp-payment.action.test.ts`
    - Mock `resolveSellerCheckoutCredentialsService` and the MP `MerchantOrder` client
  - [ ] 1.2 Extend types in `features/marketplace/types/marketplace.types.ts`
    - Add `preferenceId: string` (non-optional) to `MpPosQrData`
  - [ ] 1.3 Extend types in `features/marketplace/types/components.ts`
    - Add `| { status: 'paid'; amount: number }` and `| { status: 'expired' }` to `QrState` union
    - Add optional `onClearCart?: () => void` to `MpDynamicQrBlockProps`
  - [ ] 1.4 Extend `PosHeaderProps` in `features/sales/types/`
    - Add optional `onOpenLastOrders?: () => void` to the props type
    - Reuse the existing optional-prop pattern already in that file
  - [ ] 1.5 Update `features/marketplace/actions/generate-pos-mp-qr.action.ts`
    - Capture `preference.id` from the MP SDK `Preference.create()` response
    - Throw a descriptive error if `preference.id` is absent
    - Include `preferenceId` in the `formatSuccess` payload alongside the existing `qrDataUrl`
  - [ ] 1.6 Create `features/marketplace/actions/check-pos-mp-payment.action.ts`
    - Signature: `checkPosMpPaymentAction(storeId: string, preferenceId: string): Promise<ServerResponse<{ status: 'paid' | 'pending'; paidAmount: number }>>`
    - Auth-gate with `requireAuth` + `requireStoreAccessForAction` (same pattern as `generatePosMpQrAction`)
    - Resolve seller credentials via `resolveSellerCheckoutCredentialsService(storeId, 0)` — pass `0` as the dummy order total
    - Call `GET /merchant_orders?preference_id={preferenceId}` via the MP SDK `MerchantOrder` client using the resolved access token
    - Return `{ status: 'paid', paidAmount }` when any order in the response has `paid_amount >= total_amount`
    - Return `{ status: 'pending', paidAmount: 0 }` otherwise
    - Wrap the entire body in try/catch; return `{ hasError: true }` on any exception
    - File naming: `check-pos-mp-payment.action.ts`, no class usage (functions only)
  - [ ] 1.7 Add i18n keys under `store.sales.pos.payment.mpQr` in both `messages/es.json` and `messages/en.json`
    - `paid` — "¡Pago recibido!" / "Payment received!"
    - `paidAmount` — "¡Pago recibido! ${amount}" / "Payment received! ${amount}" (used with formatted currency)
    - `expired` — "El QR expiró — generá uno nuevo" / "QR expired — generate a new one"
    - `clearCart` — "Limpiar carrito" / "Clear cart"
  - [ ] 1.8 Run only the tests written in 1.1
    - `bun test __tests__/features/marketplace/actions/check-pos-mp-payment.action.test.ts`
    - Verify all 2–4 tests pass before proceeding

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- `MpPosQrData` includes `preferenceId: string`
- `QrState` union includes `paid` and `expired` variants
- `MpDynamicQrBlockProps` includes optional `onClearCart`
- `generatePosMpQrAction` returns `preferenceId` in its payload and throws when the MP response omits it
- `checkPosMpPaymentAction` is correctly auth-gated and returns `paid`/`pending`/error shapes
- i18n keys present in both locale files

---

#### Task Group 2: QR Polling UI & Prop Threading
**Dependencies:** Task Group 1

- [ ] 2.0 Complete QR polling logic and prop threading through checkout form
  - [ ] 2.1 Write 2–4 focused tests for the polling behavior in `MpDynamicQrBlock`
    - Test: transitions to `paid` state when `checkPosMpPaymentAction` resolves with `status: 'paid'`
    - Test: transitions to `expired` state after 5 minutes of polling (mock time advance)
    - Test: cancels polling when `amount` prop changes
    - Test: transitions to `error` state after 3 consecutive errors from `checkPosMpPaymentAction`
    - Place under `__tests__/features/marketplace/components/mp-dynamic-qr-block.test.tsx`
    - Mock `checkPosMpPaymentAction`; use fake timers for interval/timeout assertions
  - [ ] 2.2 Add polling refs to `features/marketplace/components/mp-dynamic-qr-block.tsx`
    - Add `pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)` alongside existing `timerRef`
    - Add `pollStartTimeRef = useRef<number | null>(null)` for the 5-minute expiry check
    - Add `consecutiveErrorCountRef = useRef<number>(0)` to track consecutive poll failures
  - [ ] 2.3 Implement the polling `useEffect` in `MpDynamicQrBlock`
    - Start `setInterval` at 4000ms immediately after `state.status === 'success'` (state includes `preferenceId`)
    - Set `pollStartTimeRef.current = Date.now()` when the interval starts
    - On each tick:
      1. Check `Date.now() - pollStartTimeRef.current >= 5 * 60 * 1000` — if true, clear interval and transition to `{ status: 'expired' }`
      2. Call `checkPosMpPaymentAction(storeId, preferenceId)` (storeId comes from existing props)
      3. On `hasError: true`: increment `consecutiveErrorCountRef.current`; if it reaches 3, clear interval and transition to `error` state
      4. On `status: 'paid'`: clear interval, reset error counter, transition to `{ status: 'paid'; amount: paidAmount }`, fire `toast.success` with formatted currency
      5. On `status: 'pending'`: reset `consecutiveErrorCountRef.current = 0`
    - Return a cleanup that calls `clearInterval(pollIntervalRef.current)` from the `useEffect` that starts polling
    - Extend the existing `useEffect([amount, generate])` cleanup to also call `clearInterval(pollIntervalRef.current)` and reset refs
  - [ ] 2.4 Render `paid` and `expired` states in `MpDynamicQrBlock`
    - `paid` state: large green check icon (`CheckCircle` from lucide-react), "¡Pago recibido! $X" using i18n key, "Limpiar carrito" `Button` that calls `onClearCart?.()` — styled consistent with existing success patterns
    - `expired` state: inline message using i18n `mpQr.expired` key + refresh button — reuse the same JSX pattern already used for `error` state (same icon, same button label)
    - Polling never renders a loading overlay — only these terminal states are visible
  - [ ] 2.5 Thread `onClearCart` through checkout form components (top-down, start from the bottom)
    - `features/sales/components/checkout-form/steps/checkout-single-step.tsx`: add `onClearCart?: () => void` to `CheckoutSingleStepProps`; pass it down to `<MpDynamicQrBlock onClearCart={onClearCart} />`
    - `features/sales/components/checkout-form/pos-checkout-form-content.tsx`: add prop to its props interface and pass through to `CheckoutSingleStep`
    - `features/sales/components/checkout-form/pos-checkout-form-dialog.tsx`: add prop to its props interface and pass through to `PosCheckoutFormContent`
    - `features/sales/components/pos-page-content.tsx` (`PosPageContentBody`): pass `onClearCart={() => { setCartItems([]); toast(t('cartCleared')) }}` — reuse the same logic already present in `handleToolbarAction('void')`
  - [ ] 2.6 Run only the tests written in 2.1
    - `bun test __tests__/features/marketplace/components/mp-dynamic-qr-block.test.tsx`
    - Verify all 2–4 tests pass before proceeding

**Acceptance Criteria:**
- The 2–4 tests written in 2.1 pass
- Polling starts automatically after QR generation succeeds
- `paid` state renders green check, toast fires, "Limpiar carrito" button calls `onClearCart`
- `expired` state renders inline message and refresh button
- 3 consecutive errors surface as `error` state
- 5-minute timeout transitions to `expired` state
- Polling cancels cleanly on `amount` change and on unmount
- `onClearCart` is threaded through all four checkout-form layers without TypeScript errors

---

### Part 2 — Últimas ventas Drawer

#### Task Group 3: Drawer Data Layer & i18n
**Dependencies:** Task Group 1 (auth-gate patterns)

- [ ] 3.0 Complete data layer, action, hook, and i18n keys for the drawer
  - [ ] 3.1 Write 2–4 focused tests for `getPosLastOrdersForDrawerAction`
    - Test: returns only today's orders for the given store (no cross-store data, no yesterday's orders)
    - Test: includes `paymentMethod` from the first `OrderPayment` row; `null` when no payment row exists
    - Test: is auth-gated (unauthenticated call returns `hasError: true`)
    - Place under `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts`
    - Use a Prisma test database or mock `prisma` client
  - [ ] 3.2 Add `PosLastOrderDrawerRow` type to `features/sales/types/pos.types.ts`
    - Fields: `id: string`, `saleNumber: number`, `total: number`, `currency: string`, `lifecycleStatus: string`, `paymentStatus: string`, `paymentMethod: string | null`, `createdAt: string` (ISO string)
    - Export from the types index if one exists for the sales feature
  - [ ] 3.3 Create `features/sales/data/get-last-orders-for-drawer.data.ts`
    - Filter `Order` by `storeId` and `createdAt: { gte: startOfToday }` where `startOfToday = new Date()` with `setHours(0, 0, 0, 0)`
    - Include `payments: { orderBy: { createdAt: 'asc' }, take: 1, select: { method: true } }`
    - Order by `createdAt: 'desc'`, limit 15 (`take: 15`)
    - Map result to `PosLastOrderDrawerRow[]` — take `payments[0]?.method ?? null` as `paymentMethod`
    - Return type is `PosLastOrderDrawerRow[]`
    - Follow the same structure and query style as `features/sales/data/get-last-orders-by-store.data.ts`
    - File naming: `get-last-orders-for-drawer.data.ts`
  - [ ] 3.4 Create `features/sales/actions/get-last-orders-for-drawer.action.ts`
    - Signature: `getPosLastOrdersForDrawerAction(storeId: string): Promise<ServerResponse<PosLastOrderDrawerRow[]>>`
    - Auth-gate with `requireAuth` + `requireStoreAccessForAction`
    - Delegate entirely to `getLastOrdersForDrawerData(storeId)`
    - Wrap in `actionWrapper` for consistent error handling
    - File naming: `get-last-orders-for-drawer.action.ts`
  - [ ] 3.5 Create `features/sales/hooks/use-pos-last-orders-drawer.ts`
    - Signature: `usePosLastOrdersDrawer(storeId: string | null, open: boolean)`
    - Only fetch when `open === true` AND `storeId` is not null
    - Use `useTransition` + `useState<PosLastOrderDrawerRow[]>` (same pattern as `usePosLastOrders`)
    - Expose `{ orders, isPending, refresh }` — `refresh` is a function that re-triggers the fetch
    - `useEffect` depends on `[storeId, open]`; only runs fetch when both conditions are met
    - File naming: `use-pos-last-orders-drawer.ts`
  - [ ] 3.6 Add i18n keys under `store.sales.pos.lastOrdersDrawer` in both `messages/es.json` and `messages/en.json`
    - `title` — "Últimas ventas" / "Today's sales"
    - `refresh` — "Actualizar" / "Refresh"
    - `empty` — "No hay ventas hoy" / "No sales today"
    - `noMethod` — "Sin método" / "No method"
    - `openButton` — "Últimas ventas" / "Today's sales" (tooltip)
    - `close` — "Cerrar" / "Close"
  - [ ] 3.7 Run only the tests written in 3.1
    - `bun test __tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts`
    - Verify all 2–4 tests pass before proceeding

**Acceptance Criteria:**
- The 2–4 tests written in 3.1 pass
- `PosLastOrderDrawerRow` type is defined and exported
- Data function filters to today UTC, joins first payment method, limits to 15, orders desc
- Action is auth-gated and delegates correctly
- Hook only fetches when `open === true` and `storeId` is set; `refresh` re-fetches
- i18n keys present in both locale files

---

#### Task Group 4: Drawer UI & Header Integration
**Dependencies:** Task Groups 3

- [ ] 4.0 Complete drawer component, header button, and state wiring
  - [ ] 4.1 Write 2–4 focused tests for `PosLastOrdersDrawer`
    - Test: renders skeleton rows while `isPending` is true
    - Test: renders empty state when `orders` is empty
    - Test: renders order row with time, total, payment method label, and badges when orders are present
    - Test: "Refresh" button calls `refresh` from the hook
    - Place under `__tests__/features/sales/components/pos-last-orders-drawer.test.tsx`
    - Mock `usePosLastOrdersDrawer` hook
  - [ ] 4.2 Create `features/sales/components/pos-last-orders-drawer.tsx`
    - Responsive layout: `hidden md:block` wrapping a `Sheet` (right-side, ~384px width); `block md:hidden` wrapping a bottom `Drawer` — use `useIsMobile` hook from `features/global/hooks/use-mobile.ts` to branch, following the `NotificationBell` pattern
    - Drawer/Sheet receives `open` and `onClose` props from the parent
    - Header: title using `lastOrdersDrawer.title` i18n key + `Button` with icon `RefreshCw` (icon-sm variant), tooltip using `lastOrdersDrawer.refresh` key — calls `refresh()` from `usePosLastOrdersDrawer`
    - Call `usePosLastOrdersDrawer(storeId, open)` inside the component
    - Loading state: render 5 skeleton rows — reuse `OrderRowSkeleton` directly from `features/sales/components/pos-last-orders.tsx` (import it, do not copy)
    - Empty state: centered neutral icon + `lastOrdersDrawer.empty` i18n text
    - Order row layout (not clickable): time exact `HH:MM` using `format(new Date(createdAt), 'HH:mm')`, total formatted with `formatCurrency`, payment method label using existing `orders.paymentMethods` i18n keys where available with `lastOrdersDrawer.noMethod` fallback when `paymentMethod` is null, `PaymentBadge` and `LifecycleBadge` reused from `pos-last-orders.tsx`, sale number `#XXXX` zero-padded to 4 digits
    - Rows are `div`s, not `a`/`button` elements (read-only V1)
    - Props interface: `{ storeId: string | null; open: boolean; onClose: () => void }`
    - File naming: `pos-last-orders-drawer.tsx`
  - [ ] 4.3 Update `features/sales/components/pos-header.tsx`
    - Add `onOpenLastOrders?: () => void` to `PosHeaderProps` (already added in 1.4; connect it here)
    - Add a `Button` with `icon-sm` variant, icon `ClipboardList` (lucide-react), tooltip from `lastOrdersDrawer.openButton` i18n key
    - Place the button before the existing right-side separator `div` in the flex container
    - Button calls `onOpenLastOrders?.()` on click
  - [ ] 4.4 Update `features/sales/components/pos-page-content.tsx` (`PosPageContentBody`)
    - Add `const [lastOrdersOpen, setLastOrdersOpen] = useState(false)`
    - Pass `onOpenLastOrders={() => setLastOrdersOpen(true)}` to `<PosHeader />`
    - Render `<PosLastOrdersDrawer storeId={storeId} open={lastOrdersOpen} onClose={() => setLastOrdersOpen(false)} />` at the bottom of the outer `div`, alongside the existing `PosCheckoutFormDialog` and `ConfirmDialog`
  - [ ] 4.5 Run only the tests written in 4.1
    - `bun test __tests__/features/sales/components/pos-last-orders-drawer.test.tsx`
    - Verify all 2–4 tests pass before proceeding

**Acceptance Criteria:**
- The 2–4 tests written in 4.1 pass
- Desktop renders a right-side Sheet (~384px); mobile renders a bottom Drawer
- Loading state shows skeleton rows; empty state shows centered message
- Order rows display time, currency, payment method, both badges, and sale number
- Rows are not interactive links
- Refresh button re-fetches data
- `ClipboardList` button is visible in the POS header and opens the drawer
- Open/close state is managed in `PosPageContentBody` with no prop-drilling beyond one level

---

### Testing

#### Task Group 5: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–4

- [ ] 5.0 Review existing tests and fill critical gaps only
  - [ ] 5.1 Review all tests written in Task Groups 1–4
    - Group 1 wrote 2–4 tests for `checkPosMpPaymentAction`
    - Group 2 wrote 2–4 tests for `MpDynamicQrBlock` polling behavior
    - Group 3 wrote 2–4 tests for `getPosLastOrdersForDrawerAction`
    - Group 4 wrote 2–4 tests for `PosLastOrdersDrawer`
    - Total: approximately 8–16 existing tests
  - [ ] 5.2 Identify critical gaps for this feature only
    - Focus on: does QR polling clean up correctly when unmounting mid-poll? Does `onClearCart` propagate end-to-end from `MpDynamicQrBlock` up to `PosPageContentBody`?
    - Do NOT assess general application coverage
  - [ ] 5.3 Write up to 10 additional tests if needed
    - Priority: end-to-end integration of the `onClearCart` prop chain
    - Priority: `generatePosMpQrAction` now throws when `preference.id` is absent — test this new behavior
    - Skip redundant unit tests already covered in Groups 1–4
  - [ ] 5.4 Run all feature-specific tests
    - `bun test __tests__/features/marketplace/ __tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts __tests__/features/sales/components/pos-last-orders-drawer.test.tsx`
    - Expected total: approximately 18–26 tests
    - Do NOT run the full test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 18–26 tests total)
- Critical user workflows covered: QR generates → polling starts → payment detected → cart cleared
- Today's sales drawer opens, loads, shows data, refreshes
- No more than 10 additional tests added beyond Groups 1–4

---

## Execution Order

1. **Task Group 1** — Marketplace types, generate action update, new check action, i18n QR keys
2. **Task Group 2** — Polling logic in `MpDynamicQrBlock` + `onClearCart` prop threading
3. **Task Group 3** — Drawer data layer (type, data fn, action, hook) + i18n drawer keys
4. **Task Group 4** — Drawer component + header button + state wiring
5. **Task Group 5** — Test review and gap fill

Groups 3 and 4 may begin in parallel with Groups 1 and 2 at the risk-tolerance of the implementer, since their data and type concerns are independent. However, to avoid merge conflicts on shared files (`pos-page-content.tsx`, `pos-header.tsx`), it is safer to complete Part 1 groups first.
