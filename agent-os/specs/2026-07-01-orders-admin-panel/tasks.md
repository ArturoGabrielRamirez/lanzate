# Task Breakdown: Orders Admin Panel

## Overview
Total Tasks: 5 task groups, ~22 sub-tasks

This is UI-only work. All backend actions (`cancelOrderAction`, `updateOrderFulfillmentAction`, `getStoreOrdersAction`, `getOrderDetailAction`) are already complete. The main deliverables are:
- Two new filter select components + extended filter bar
- New `CancelOrderDialog` form component
- Full rebuild of `OrderDatasheetCard` (i18n + dialog pattern fix)
- DIGITAL fulfillment branch in `FulfillmentActionButtons` + `FulfillmentCard` status display
- Data layer filter extension (paymentStatus, dateFrom, dateTo query params)
- One i18n fix in `OrderListFetcher`

---

## Task List

### Data Layer & Types Foundation

#### Task Group 1: Types, Schemas & Data Layer Filter Extension
**Dependencies:** None

- [x] 1.0 Complete foundation layer
  - [x] 1.1 Write 3 tests for `cancelOrderSchema` in `features/sales/__tests__/cancel-order-schema.test.ts`
    - Assert `stockReturnMode` is required (empty/undefined fails with `errors.required`)
    - Assert `reasonText` is optional (passes when undefined or empty string)
    - Assert a value outside `['RESTOCK_ALL', 'NONE']` fails validation
    - Use `vitest` + `yup.validate()` pattern matching existing `__tests__/` files
  - [x] 1.2 Add new filter fields to `GetOrdersFilters` in `features/sales/types/order-listing.types.ts`
    - Add `paymentStatus?: string`
    - Add `dateFrom?: string`
    - Add `dateTo?: string`
    - These sit alongside the existing `lifecycleStatus?: string` and `channel?: string` fields
  - [x] 1.3 Add `cancelOrderSchema` to `features/sales/schemas/order-management.schema.ts`
    - `reasonText: yup.string().trim().optional()`
    - `stockReturnMode: yup.string().oneOf(['RESTOCK_ALL', 'NONE']).required('errors.required')`
    - Follow the JSDoc comment pattern of existing schemas in that file
  - [x] 1.4 Add `CancelOrderFormValues` to `features/sales/types/order-management.types.ts`
    - Export as `yup.InferType<typeof cancelOrderSchema>`
    - Import `cancelOrderSchema` from the schemas file; place in the "Form value types" section at the bottom
  - [x] 1.5 Add `CancelOrderDialogProps` to `features/sales/types/order-detail.types.ts`
    - Fields: `orderId: string`, `open: boolean`, `onOpenChange: (open: boolean) => void`
    - Place alongside `AddPaymentDialogProps`, `DispatchDialogProps`, etc.
  - [x] 1.6 Add `digitalStatus: DigitalStatus | null` to `FulfillmentActionButtonsProps.fulfillment` in `features/sales/types/order-detail.types.ts`
    - Add the field to the inline `fulfillment` object type inside `FulfillmentActionButtonsProps`
    - Import `DigitalStatus` from `@prisma/client` (already imported in that file)
  - [x] 1.7 Add `OrderPaymentStatusSelectProps` and `OrderChannelSelectProps` to `features/sales/types/components.ts`
    - Both must be identical in shape to `OrderLifecycleStatusSelectProps`: `value: string; onChange: (value: string) => void; className?: string; open?: boolean; onOpenChange?: (open: boolean) => void`
  - [x] 1.8 Extend `parseOrderQueryParams` in `features/sales/utils/order-params.ts`
    - Add `paymentStatus: get('paymentStatus') || undefined`
    - Add `dateFrom: get('dateFrom') || undefined`
    - Add `dateTo: get('dateTo') || undefined`
    - Use the same `get()` helper already in use for `lifecycleStatus` and `channel`
    - Return all three in the return object (they will now match the updated `GetOrdersFilters` type)
  - [x] 1.9 Extend `getStoreOrdersPaginatedData` in `features/sales/data/get-store-orders-paginated.data.ts`
    - After the existing `if (filters.channel)` block, add a `if (filters.paymentStatus)` block: `where.paymentStatus = filters.paymentStatus as Prisma.EnumOrderPaymentStatusFilter`
    - Add a date range block: when `filters.dateFrom` or `filters.dateTo` is present, set `where.createdAt` with `gte` / `lte` guards; wrap each `new Date()` in an `isNaN` check and skip that bound if invalid
  - [x] 1.10 Run only the 3 tests written in 1.1
    - Verify all three schema assertions pass before proceeding

**Acceptance Criteria:**
- The 3 `cancelOrderSchema` tests pass
- `GetOrdersFilters`, `order-management.schema.ts`, `order-management.types.ts`, `order-detail.types.ts`, and `components.ts` all compile without TypeScript errors
- `parseOrderQueryParams` correctly passes through `paymentStatus`, `dateFrom`, and `dateTo`
- `getStoreOrdersPaginatedData` applies the new WHERE conditions when each filter is present

---

### Order List Filter Extension

#### Task Group 2: New Filter Select Components & Extended Filter Bar
**Dependencies:** Task Group 1

- [x] 2.0 Complete filter extension layer
  - [x] 2.1 Write 3 tests for `parseOrderQueryParams` in `features/sales/__tests__/order-params.test.ts`
    - Assert `paymentStatus` is correctly extracted from raw searchParams and returned
    - Assert `dateFrom` and `dateTo` are correctly extracted and returned
    - Assert all three return `undefined` when absent from searchParams (no empty-string leak)
    - Use vitest; import `parseOrderQueryParams` directly
  - [x] 2.2 Create `features/sales/components/order-payment-status-select.tsx`
    - Duplicate the exact structure of `order-lifecycle-status-select.tsx` (DropdownMenu → Button trigger → DropdownMenuContent → DropdownMenuItems)
    - Props: use `OrderPaymentStatusSelectProps` from `features/sales/types/components.ts`
    - Status options array: `{ value: '', label: t('orders.filters.paymentStatusAll') }` + one entry per value in `['UNPAID', 'PARTIALLY_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']` using `t('orders.paymentStatus.{value}')` keys
    - `currentOption` lookup pattern must be identical to `OrderLifecycleStatusSelect`
    - Export as named function `OrderPaymentStatusSelect`
  - [x] 2.3 Create `features/sales/components/order-channel-select.tsx`
    - Same structure as task 2.2 but for channel
    - Props: use `OrderChannelSelectProps` from `features/sales/types/components.ts`
    - Options: `{ value: '', label: t('orders.filters.channelAll') }` + `POS` → `t('orders.channel.POS')`, `STOREFRONT` → `t('orders.channel.STOREFRONT')`
    - Export as named function `OrderChannelSelect`
  - [x] 2.4 Extend `features/sales/components/order-filters.tsx` — do not restructure; only extend
    - In the `useQueryStates` params object, add `paymentStatus: parseAsString.withDefault('')`, `dateFrom: parseAsString.withDefault('')`, and `dateTo: parseAsString.withDefault('')`; note `channel` is already present — do not re-add it
    - Add `handlePaymentStatusChange` following the same `startTransition` + `setParams` pattern as `handleStatusChange`; add `handleChannelChange` the same way; both must reset `page: 1`
    - Update `activeFiltersCount` to include `params.channel !== ''`, `params.paymentStatus !== ''`, `params.dateFrom !== ''`, `params.dateTo !== ''` alongside the existing checks
    - Update `handleClearFilters` to reset `paymentStatus: '', dateFrom: '', dateTo: ''` alongside existing resets (channel was already there)
    - Import `OrderPaymentStatusSelect` and `OrderChannelSelect`
    - **Desktop right-side filter row** (`hidden md:flex` div): render `OrderPaymentStatusSelect` and `OrderChannelSelect` immediately after (or alongside) the existing `OrderLifecycleStatusSelect`; add two `InputField` components with `type="date"` for `dateFrom` and `dateTo`, wired directly to `setParams` on change (no debounce needed for date inputs)
    - **Mobile Drawer filter panel** (`flex flex-col gap-3 px-4` div): add the same four controls with their section labels using the `text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80` heading style matching the existing `statusLabel` heading
  - [x] 2.5 Run only the 3 tests written in 2.1

**Acceptance Criteria:**
- The 3 `parseOrderQueryParams` tests pass
- `OrderPaymentStatusSelect` and `OrderChannelSelect` render with the same visual and interaction pattern as `OrderLifecycleStatusSelect`
- All six filter controls appear in both desktop and mobile filter slots
- `activeFiltersCount` and `handleClearFilters` correctly account for all new params
- Existing debounced search, layout toggle, keyboard shortcuts (B / F), and mobile Drawer trigger remain completely intact

---

### CancelOrderDialog & Datasheet Card Rebuild

#### Task Group 3: i18n Fix, New Cancel Dialog, Datasheet Rebuild & Typo Correction
**Dependencies:** Task Group 1

- [x] 3.0 Complete dialog and card rebuild
  - [x] 3.1 Fix hardcoded error string in `features/sales/components/order-list-fetcher.tsx`
    - Convert the function from sync to `async`
    - Import `getTranslations` from `next-intl/server`
    - Replace the hardcoded `"Error al cargar las órdenes. Por favor, inténtalo de nuevo."` string with `(await getTranslations())('orders.list.errorLoading')` — or use a named `t` const
    - Preserve the existing `div` + `p` error markup exactly; only the text content changes
  - [x] 3.2 Create `features/sales/components/order-detail/cancel-order-dialog.tsx`
    - Follow `add-payment-dialog.tsx` exactly for component structure and resolver wiring
    - Import `yupResolver`, `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `Form`, `SelectField`, `InputField` or `TextareaField`, and the `cancelOrderSchema` / `CancelOrderFormValues` types
    - Use `Dialog responsive="drawer-mobile"` with `DialogContent size="sm"`
    - `DialogHeader`: include a `Trash2` icon and title from `t('orders.detail.actions.cancelOrder')`, plus a `DialogDescription` explaining the action
    - Form fields:
      - Optional `InputField` (or `TextareaField`) for `reasonText` — `label={t('orders.detail.cancel.reasonLabel')}`, not required
      - Required `SelectField` for `stockReturnMode` — options: `{ value: 'RESTOCK_ALL', label: t('orders.detail.cancel.restockAll') }` and `{ value: 'NONE', label: t('orders.detail.cancel.noRestock') }`
    - `formAction`: call `cancelOrderAction({ orderId, reasonText: data.reasonText, stockReturnMode: data.stockReturnMode })`; on success call `router.refresh()` then `onOpenChange(false)`; on error use `toast.error(translateMessageKey(result.message, tGlobal, unexpectedError))` following the `payment-card-row.tsx` pattern
    - Pass `contentButton={t('orders.detail.actions.cancelConfirm')}` with the Form's `submitButtonProps={{ variant: 'destructive' }}` (or equivalent prop) to make the submit button destructive
    - Default form values: `{ stockReturnMode: 'RESTOCK_ALL', reasonText: '' }`
    - Export as named function `CancelOrderDialog`; props type is `CancelOrderDialogProps` from `order-detail.types.ts`
  - [x] 3.3 Rebuild `features/sales/components/order-detail/order-datasheet-card.tsx`
    - Rename the exported component from `OrderDatashetCard` to `OrderDatasheetCard` (fix the typo)
    - Replace every hardcoded Spanish label with `useTranslations` keys:
      - `"PAGO"` (MetaItem keyLabel) → `t('detail.datasheet.payment')`
      - `"ÍTEMS"` → `t('detail.datasheet.items')`
      - `"CLIENTE"` → `t('detail.datasheet.customer')`
      - `"CANAL"` → `t('detail.datasheet.channel')`
      - `"SUCURSAL"` → `t('detail.datasheet.branch')`
      - `"Total"` (inline span) → `t('detail.datasheet.total')`
      - `"Estado"` (Text label above badges) → `t('detail.datasheet.status')`
      - `"Datasheet"` (BaseCardHeader title) → `t('detail.datasheet.title')`
      - The `fulfillmentKeyLabel` logic (`fulfillmentType === 'PICKUP' ? 'RETIRO' : 'ENVÍO'`) — replace with `t('detail.datasheet.fulfillment')` or the relevant typed fulfillment label already used elsewhere
      - The `uniqueProductCount === 1 ? "producto" : "productos"` inline plural — replace with `t('detail.datasheet.products', { count: uniqueProductCount })`
    - Remove `isCancelling` state, remove `handleCancelOrder` function, remove the `window.confirm` flow entirely
    - Add `const [cancelOpen, setCancelOpen] = useState(false)`
    - Change the cancel button `onClick` to `() => setCancelOpen(true)` — remove `disabled={isCancelling}`
    - Render `<CancelOrderDialog orderId={order.id} open={cancelOpen} onOpenChange={setCancelOpen} />` at the bottom of the JSX (below `BaseCardFooter`), inside the outer return fragment or directly after `BaseCard`
    - Keep `BaseCard` → `BaseCardHeader` → `BaseCardContent` (MetaItem grid) → `BaseCardFooter` (print + cancel buttons) structure unchanged
    - Keep `isTerminal` check and `!isTerminal &&` guard on the cancel button
    - Import `CancelOrderDialog` from `./cancel-order-dialog`
  - [x] 3.4 Fix the fetcher file `features/sales/components/order-detail/order-datasheet-fetcher.tsx`
    - Rename the exported function from `OrderDatashetFetcher` to `OrderDatasheetFetcher`
    - Update the import of the card component from `OrderDatashetCard` to `OrderDatasheetCard`
    - Update JSX usage from `<OrderDatashetCard` to `<OrderDatasheetCard`
  - [x] 3.5 Update import in `features/sales/components/order-detail/order-detail-content.tsx`
    - Change the import from `{ OrderDatashetFetcher }` to `{ OrderDatasheetFetcher }`
    - Change the JSX usage from `<OrderDatashetFetcher` to `<OrderDatasheetFetcher`

**Acceptance Criteria:**
- `order-list-fetcher.tsx` error message is driven by `getTranslations` with no hardcoded Spanish text
- `CancelOrderDialog` opens as a `Dialog responsive="drawer-mobile"` with the correct form fields and a destructive submit button
- `OrderDatasheetCard` has zero hardcoded Spanish strings; all labels use `useTranslations` keys
- Clicking "Cancel order" in the card opens `CancelOrderDialog` (no `window.confirm` anywhere)
- The typo `Datashet` is corrected to `Datasheet` in both the card component name and the fetcher function name
- `order-detail-content.tsx` references the corrected name and the page still renders without errors

---

### DIGITAL Fulfillment Enhancements

#### Task Group 4: DIGITAL Action Buttons & Status Display
**Dependencies:** Task Group 1 (for the type update to `FulfillmentActionButtonsProps`)

- [x] 4.0 Complete DIGITAL fulfillment enhancements
  - [x] 4.1 Verify `digitalStatus` is available at the call site
    - Confirm `getOrderDetailData` uses `include` (not `select`) for `fulfillments`, so all scalar fields including `digitalStatus` are present — confirmed in the existing file; no code change needed
    - Confirm `serialize-order-detail.ts` uses `...order` spread so `fulfillments[*].digitalStatus` flows through untransformed — confirmed; no code change needed
    - Note: the `FulfillmentActionButtonsProps.fulfillment` type update (adding `digitalStatus: DigitalStatus | null`) was done in Task 1.6; this task just consumes it
  - [x] 4.2 Extend `features/sales/components/order-detail/fulfillment-action-buttons.tsx` with DIGITAL branch
    - Add `const [revokeOpen, setRevokeOpen] = useState(false)` alongside existing `dispatchOpen` state — do not rename or move existing state
    - Import `ConfirmDialog` from `@/features/global/components/dialog/confirm-dialog`
    - Add a third `if (fulfillment.type === 'DIGITAL')` block after the DELIVERY block and before the final `return null`; do not restructure the existing PICKUP and DELIVERY blocks
    - Inside the DIGITAL block:
      - If `fulfillment.digitalStatus === 'PENDING'`: render a "Make available" `Button` (size `sm`, with an appropriate icon) that calls `handleUpdate('makeAvailable', { digitalStatus: 'AVAILABLE', status: 'IN_PROGRESS' }, 'detail.actions.makeAvailableSuccess')`; apply `isLoading` and `disabled` the same way as other buttons in this component
      - If `fulfillment.digitalStatus === 'AVAILABLE' || fulfillment.digitalStatus === 'DELIVERED'`: render a destructive "Revoke access" `Button` that sets `setRevokeOpen(true)`, plus a `ConfirmDialog` with `variant="destructive"` wired to `revokeOpen` / `setRevokeOpen`, where `onConfirm` calls `handleUpdate('revokeAccess', { digitalStatus: 'REVOKED', status: 'CANCELLED' }, 'detail.actions.revokeAccessSuccess')`
      - If `fulfillment.digitalStatus === 'EXPIRED'`, `'REVOKED'`, or if `fulfillment.status === 'COMPLETED'` or `'CANCELLED'`: `return null` (terminal — no actions)
    - All button labels and `ConfirmDialog` title/description must use `t()` with appropriate keys (e.g., `t('detail.actions.makeAvailable')`, `t('detail.actions.revokeAccess')`)
  - [x] 4.3 Extend `features/sales/components/order-detail/fulfillment-card.tsx` with `digitalStatus` display
    - Inside the `@container` grid div, after the existing `downloadCount` Item block, add a new `Item` block: render when `fulfillment.type === 'DIGITAL' && fulfillment.digitalStatus != null`
    - Display using `t('fulfillmentDigitalStatus.{fulfillment.digitalStatus}')` as the suffix value
    - Use an appropriate icon (e.g., `ShieldCheck` or `Signal` from lucide-react) and `iconVariant="primary"`
    - Keep `layout="horizontal"`, `size="sm"`, `padding="none"`, `rounded="md"`, `variant="ghost"`, `className="border-0"` to match the surrounding Items

**Acceptance Criteria:**
- `digitalStatus` is correctly typed in `FulfillmentActionButtonsProps` and available at render time
- PENDING digital fulfillments display a "Make available" button that triggers the correct action
- AVAILABLE / DELIVERED digital fulfillments display a "Revoke access" button gated behind a destructive `ConfirmDialog`
- Terminal digital states (EXPIRED, REVOKED, COMPLETED, CANCELLED) display no action buttons
- `FulfillmentCard` shows a `digitalStatus` Item for DIGITAL type fulfillments

---

### Testing

#### Task Group 5: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–4

- [x] 5.0 Review existing feature tests and fill critical gaps
  - [x] 5.1 Review tests from Task Groups 1 and 2
    - Review the 3 `cancelOrderSchema` tests written in Task 1.1
    - Review the 3 `parseOrderQueryParams` tests written in Task 2.1
    - Total existing feature tests: 6
  - [x] 5.2 Analyze test coverage gaps for this spec's feature only
    - Identify untested: `getStoreOrdersPaginatedData` filter application (paymentStatus, date range, absent params)
    - Do not assess the full application test suite — scope to this spec only
  - [x] 5.3 Write up to 4 additional integration-level tests for `getStoreOrdersPaginatedData` in `features/sales/__tests__/get-store-orders-paginated.test.ts`
    - Mock Prisma using vitest mocks or an in-memory approach consistent with existing test files
    - Assert `where.paymentStatus` is applied (and cast correctly) when `filters.paymentStatus` is set
    - Assert `where.createdAt.gte` and `where.createdAt.lte` are applied when both `dateFrom` and `dateTo` are valid ISO strings
    - Assert `where.createdAt` is absent when both date params are undefined
    - Assert `where.paymentStatus` is absent when `filters.paymentStatus` is undefined
  - [x] 5.4 Run only the feature-specific tests
    - Run `features/sales/__tests__/cancel-order-schema.test.ts` (3 tests)
    - Run `features/sales/__tests__/order-params.test.ts` (3 tests)
    - Run `features/sales/__tests__/get-store-orders-paginated.test.ts` (up to 4 tests)
    - Expected total: 10 tests maximum
    - Do not run the full vitest suite at this stage

**Acceptance Criteria:**
- All 10 feature-specific tests pass
- `getStoreOrdersPaginatedData` filter conditions are covered at integration level
- No more than 4 additional tests added in this group

---

## Execution Order

Recommended implementation sequence:
1. **Task Group 1** — Types, schemas, and data layer first; everything else depends on these definitions
2. **Task Group 2** — Filter components and `order-filters.tsx` extension; depends on Group 1 types
3. **Task Group 3** — `CancelOrderDialog` + `OrderDatasheetCard` rebuild; depends on Group 1 schema/types; can run in parallel with Group 2
4. **Task Group 4** — DIGITAL fulfillment enhancements; depends on Group 1 type update; can run in parallel with Groups 2–3
5. **Task Group 5** — Test gap analysis; runs last after all implementation is complete

## Files Created

- `features/sales/components/order-payment-status-select.tsx` — new
- `features/sales/components/order-channel-select.tsx` — new
- `features/sales/components/order-detail/cancel-order-dialog.tsx` — new
- `features/sales/__tests__/cancel-order-schema.test.ts` — new
- `features/sales/__tests__/order-params.test.ts` — new
- `features/sales/__tests__/get-store-orders-paginated.test.ts` — new

## Files Modified

- `features/sales/types/order-listing.types.ts` — add 3 filter fields
- `features/sales/schemas/order-management.schema.ts` — add `cancelOrderSchema`
- `features/sales/types/order-management.types.ts` — add `CancelOrderFormValues`
- `features/sales/types/order-detail.types.ts` — add `CancelOrderDialogProps`, extend `FulfillmentActionButtonsProps`
- `features/sales/types/components.ts` — add 2 new select props interfaces
- `features/sales/utils/order-params.ts` — extract 3 new params
- `features/sales/data/get-store-orders-paginated.data.ts` — apply 2 new WHERE conditions
- `features/sales/components/order-list-fetcher.tsx` — i18n fix (async + `getTranslations`)
- `features/sales/components/order-filters.tsx` — extend params, handlers, and rendered controls
- `features/sales/components/order-detail/order-datasheet-card.tsx` — full rebuild (typo + i18n + dialog)
- `features/sales/components/order-detail/order-datasheet-fetcher.tsx` — rename typo
- `features/sales/components/order-detail/order-detail-content.tsx` — update import
- `features/sales/components/order-detail/fulfillment-action-buttons.tsx` — add DIGITAL branch
- `features/sales/components/order-detail/fulfillment-card.tsx` — add digitalStatus Item
- `features/sales/components/order-detail/order-detail-fulfillment.tsx` — pass digitalStatus to FulfillmentActionButtons
- `features/global/types/form.ts` — add submitButtonVariant prop
- `features/global/components/form/Form.tsx` — pass submitButtonVariant to LoadingSubmitButton
- `features/global/components/form/loading-submit-button.tsx` — support variant prop
- `messages/en.json` — all new i18n keys
- `messages/es.json` — all new i18n keys
