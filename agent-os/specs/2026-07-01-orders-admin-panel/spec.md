# Specification: Orders Admin Panel

## Goal
Complete the admin UI for `/stores/[slug]/orders` and `/stores/[slug]/orders/[orderId]` by extending filters (paymentStatus, channel UI, date range), rebuilding the single non-compliant component (`OrderDatasheetCard`) with full i18n and proper dialog patterns, adding DIGITAL fulfillment action buttons, and wiring a new `CancelOrderDialog` — all using the existing V4 backend actions with no service or schema-level changes beyond a new cancel form schema.

## User Stories
- As a store admin, I want to filter orders by payment status, channel, and date range so that I can quickly surface orders that need attention without manual scrolling.
- As a store admin, I want to cancel an order via a proper dialog (with optional reason and stock return mode) so that cancellations are deliberate and auditable.
- As a store admin, I want to manage DIGITAL fulfillments (release or revoke access) from the order detail page so that I can control download delivery for digital products.

## Specific Requirements

**Extend Order List Filters — paymentStatus, channel UI, and date range**
- Add `paymentStatus: parseAsString.withDefault('')`, `dateFrom: parseAsString.withDefault('')`, and `dateTo: parseAsString.withDefault('')` to `useQueryStates` in `order-filters.tsx`; note `channel` is already in URL state but has no rendered UI control — add it now.
- Create `OrderPaymentStatusSelect` in `features/sales/components/order-payment-status-select.tsx` with options: all / UNPAID / PARTIALLY_PAID / PAID / PARTIALLY_REFUNDED / REFUNDED.
- Create `OrderChannelSelect` in `features/sales/components/order-channel-select.tsx` with options: all / POS / STOREFRONT.
- Both new selects must mirror `OrderLifecycleStatusSelect` exactly: same DropdownMenu structure, same props shape (`value`, `onChange`, `className`, `open`, `onOpenChange`), and `useTranslations` for all labels.
- Add `OrderPaymentStatusSelectProps` and `OrderChannelSelectProps` to `features/sales/types/components.ts` matching `OrderLifecycleStatusSelectProps`.
- Render all new controls in both the desktop right-side filter row and inside the mobile `Drawer` filter panel in `order-filters.tsx`; add date range via two date-type `InputField`s (dateFrom / dateTo) in the same locations.
- Update `activeFiltersCount` to include `channel`, `paymentStatus`, `dateFrom`, and `dateTo`; update `handleClearFilters` to reset all four new params alongside existing ones.

**Extend Data Layer for New Filter Fields**
- Add `paymentStatus?: string`, `dateFrom?: string`, `dateTo?: string` to `GetOrdersFilters` in `order-listing.types.ts`.
- In `parseOrderQueryParams` (`order-params.ts`), extract and return `paymentStatus`, `dateFrom`, `dateTo` using the same `get()` helper pattern already used for `lifecycleStatus` and `channel`.
- In `getStoreOrdersPaginatedData`, apply `where.paymentStatus` when `filters.paymentStatus` is set (same cast pattern as `lifecycleStatus`); apply `where.createdAt: { gte: new Date(dateFrom), lte: new Date(dateTo) }` when either date param is present, guarding with `isNaN` checks.

**Rebuild `OrderDatasheetCard` and Fix Typo**
- The file is already named `order-datasheet-card.tsx` — only the exported component name has the typo. Rename `OrderDatashetCard` → `OrderDatasheetCard` in the component file, rename `OrderDatashetFetcher` → `OrderDatasheetFetcher` in the fetcher file, and update the import in `order-detail-content.tsx` accordingly.
- Replace every hardcoded Spanish label with `useTranslations` keys; keys to introduce: `orders.detail.datasheet.payment`, `orders.detail.datasheet.items`, `orders.detail.datasheet.customer`, `orders.detail.datasheet.channel`, `orders.detail.datasheet.branch`, `orders.detail.datasheet.total`, and a pluralized `orders.detail.datasheet.products` (with `{count}` interpolation); replace the inline RETIRO/ENVÍO string with `t('orders.fulfillmentType.{type}')` already used elsewhere.
- Remove the `window.confirm` cancel flow and `isCancelling` state; replace with a `cancelOpen: boolean` state wired to a `CancelOrderDialog` instance rendered at the bottom of the component.
- Keep the existing visual structure: `BaseCard` → `BaseCardHeader` → `BaseCardContent` (MetaItem grid) → `BaseCardFooter` (print button + cancel button).
- Hide the cancel button when `lifecycleStatus` is `COMPLETED` or `CANCELLED` (the existing `isTerminal` check remains).

**New `CancelOrderDialog` Component**
- Create `features/sales/components/order-detail/cancel-order-dialog.tsx` following `add-payment-dialog.tsx` exactly: `Dialog responsive="drawer-mobile"`, `Form` with `yupResolver`, `DialogHeader` with icon, `DialogDescription`, field components, and a `contentButton` label.
- Add `cancelOrderSchema` to `order-management.schema.ts`: `reasonText: yup.string().trim().optional()` and `stockReturnMode: yup.string().oneOf(['RESTOCK_ALL', 'NONE']).required('errors.required')`.
- Add `CancelOrderFormValues` as `yup.InferType<typeof cancelOrderSchema>` in `order-management.types.ts`; add `CancelOrderDialogProps` (`orderId: string`, `open: boolean`, `onOpenChange: (open: boolean) => void`) in `order-detail.types.ts`.
- Form layout: optional `InputField` (or `TextareaField`) for reason text; required `SelectField` for stock return mode with two options (RESTOCK_ALL / NONE).
- On submit: call `cancelOrderAction({ orderId, reasonText, stockReturnMode })`; on success call `router.refresh()` then `onOpenChange(false)`; on error use `toast.error` with `translateMessageKey` pattern from `payment-card-row.tsx`.
- Confirm submit button uses `variant="destructive"`.

**Extend DIGITAL Fulfillment Action Buttons**
- Add `digitalStatus: DigitalStatus | null` to the inline `fulfillment` object type inside `FulfillmentActionButtonsProps` in `order-detail.types.ts`.
- In `fulfillment-action-buttons.tsx`, add a third branch after the DELIVERY block: `if (fulfillment.type === 'DIGITAL')`.
- Inside the DIGITAL branch: if `digitalStatus === 'PENDING'`, render a "Make available" button → `handleUpdate('makeAvailable', { digitalStatus: 'AVAILABLE', status: 'IN_PROGRESS' }, 'detail.actions.makeAvailableSuccess')`.
- If `digitalStatus === 'AVAILABLE' || digitalStatus === 'DELIVERED'`, render a "Revoke access" button that sets `revokeOpen` state to `true`, plus a `ConfirmDialog` (variant `'destructive'`) that on confirm calls `handleUpdate('revokeAccess', { digitalStatus: 'REVOKED', status: 'CANCELLED' }, 'detail.actions.revokeAccessSuccess')`.
- If `digitalStatus === 'EXPIRED'` or `'REVOKED'`, or if `fulfillment.status === 'COMPLETED'` or `'CANCELLED'`, return `null` (terminal — no actions).

**Extend `FulfillmentCard` for DIGITAL Status Display**
- In `fulfillment-card.tsx`, add a `digitalStatus` `Item` inside the `@container` grid when `fulfillment.type === 'DIGITAL'` and `fulfillment.digitalStatus` is not null.
- Use translation key `orders.fulfillmentDigitalStatus.{digitalStatus}` for the displayed value; use a badge or text suffix consistent with how `deliveryStatus` / `pickupStatus` appear elsewhere in fulfillment cards.
- `digitalStatus` is already serialized via the `...order` spread in `serialize-order-detail.ts` — no serializer change needed; verify it is present at the call site.

**Fix `order-list-fetcher.tsx` i18n**
- The error state contains a hardcoded Spanish string `"Error al cargar las órdenes. Por favor, inténtalo de nuevo."`.
- Convert the component to use `getTranslations` (from `next-intl/server`, async) with key `orders.list.errorLoading` for the error message, preserving the existing error `div` markup.

**Tests for New and Extended Logic**
- Test `cancelOrderSchema`: assert `stockReturnMode` is required; `reasonText` is optional and passes when undefined or empty; values outside `['RESTOCK_ALL', 'NONE']` fail validation.
- Test `parseOrderQueryParams`: assert `paymentStatus`, `dateFrom`, `dateTo` are parsed correctly from raw searchParams and returned in the output.
- Test `getStoreOrdersPaginatedData` at integration level (or mocked Prisma): assert `where.paymentStatus` is applied when the filter is set; assert `where.createdAt` range is applied when `dateFrom`/`dateTo` are present; assert no filter is applied when params are absent.

## Visual Design
No visual assets provided. All new components and extensions must follow existing app visual patterns as seen in the current orders feature components.

## Existing Code to Leverage

**`features/sales/components/order-lifecycle-status-select.tsx`**
- Direct template for `OrderPaymentStatusSelect` and `OrderChannelSelect`: duplicate the DropdownMenu → Button trigger → DropdownMenuContent → DropdownMenuItems structure verbatim, substituting translation keys and value arrays.
- Props interface shape and the `currentOption` lookup pattern must be identical to `OrderLifecycleStatusSelectProps`.

**`features/sales/components/order-detail/add-payment-dialog.tsx`**
- Gold standard for `CancelOrderDialog`: `Dialog responsive="drawer-mobile"`, `Form` with `yupResolver`, `DialogHeader` with icon + title + description, form fields using `SelectField` / `InputField`, `contentButton` for the submit label.
- Follow the exact same component signature and resolver wiring.

**`features/sales/components/order-detail/payment-card-row.tsx` + `features/global/components/dialog/confirm-dialog.tsx`**
- Pattern for destructive action gating: local boolean `open` state, `useTransition`, `safeTranslate` / `translateMessageKey` for toast error messages, `variant="destructive"` on `ConfirmDialog`.
- Use this exact pattern for the "Revoke access" DIGITAL button and for the `CancelOrderDialog` error handling.

**`features/sales/components/order-detail/fulfillment-action-buttons.tsx`**
- Extend by adding a third `if (fulfillment.type === 'DIGITAL')` block after the DELIVERY block — do not restructure or abstract the existing flow.
- Reuse the existing `handleUpdate` helper, `startTransition`, `setPendingAction`, and toast loading/success/error pattern unchanged.

**`features/sales/components/order-filters.tsx`**
- Extend `useQueryStates` params object, `handleClearFilters`, `activeFiltersCount`, and the desktop + mobile Drawer render slots — do not restructure the component.
- The debounced search, mobile Drawer trigger, optimistic lifecycle status, and keyboard shortcut (`B`, `F`) wiring must remain completely intact.

## Out of Scope
- Bulk order actions (select multiple orders, batch cancel, batch status change)
- Converting QUOTE → OPEN (no `confirm-quote` action exists; deferred to a future sprint)
- RESTOCK_ITEMS selective restocking during cancel (per-item selection UI; deferred)
- AWAITING_STOCK and FAILED fulfillment status handling (edge cases; deferred)
- Order editing after creation (changing items, quantities, or prices)
- Adding or editing internal notes from the admin panel (`internalNotes` is read-only this sprint)
- Employee assignment to orders (deferred to employees feature)
- CSV / PDF export of the order list
- Order messaging or chat between store and customer
- Customer-facing order history (`/s/[subdomain]/my-orders` — separate spec)
