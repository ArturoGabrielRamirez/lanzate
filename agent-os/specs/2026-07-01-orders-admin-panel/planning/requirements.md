# Spec Requirements: Orders Admin Panel

## Initial Description

Panel admin de órdenes para `/stores/[slug]/orders` — Sprint 2 del roadmap. El schema V4 ya está implementado con estado dual (lifecycleStatus × paymentStatus), OrderFulfillment con sub-estados por tipo (PICKUP/DELIVERY/DIGITAL), OrderEvent para auditoría, e InventoryReservation. features/sales ya tiene todas las actions: get-store-orders, get-order-detail, update-order-fulfillment, add-order-payment, cancel-order, create-order-refund. Solo falta la UI. El backup tiene una versión con schema simple (PENDING→PROCESSING→READY) que NO se puede adaptar directamente — hay que reescribir sobre V4.

---

## Requirements Discussion

### First Round Questions

**Q1:** Looking at the branch, a lot of the UI is already partially built (order list, detail page, payment dialogs, fulfillment buttons). Is the goal to complete/polish what's there — filling the remaining gaps rather than rebuilding from scratch?

**Answer:** "Grab what's good and not costly to adapt. If something isn't clean/consistent it's better to plan it from scratch. What do you recommend?" — See the Code Quality Assessment and Component Recommendation below.

**Q2:** Cancel order: the current implementation calls `window.confirm` inline in `order-datasheet-card.tsx`. Should it be replaced with a proper Drawer/Dialog that also lets the admin choose a cancellation reason and select stock handling mode?

**Answer:** Yes — replace `window.confirm` and similar native confirm patterns with a proper Drawer/Dialog that includes a reason field and stock return mode selection (RESTOCK_ALL / NONE / RESTOCK_ITEMS).

**Q3:** Order list filters: the list currently only supports filtering by lifecycle status. Should payment status and channel filters also be added? Is a date-range filter needed?

**Answer:** Yes — add all relevant filters pertinent for an orders admin panel. This includes paymentStatus and channel. Date range: include as part of a comprehensive filter set.

**Q4:** The schema includes a DIGITAL fulfillment type with its own sub-states. Currently the fulfillment action buttons have no handling for DIGITAL orders. What should admins be able to do?

**Answer:** "Analyze the situations for this, you have more knowledge than me. What do you recommend?" — See the DIGITAL Fulfillment Recommendation below.

**Q5:** The schema also has a QUOTE lifecycle status. Are QUOTE orders in scope for this admin panel?

**Answer:** "Also advise me here — this implementation was done by my partner." — See the QUOTE Status Recommendation below.

**Q6:** `order-datasheet-card.tsx` has hardcoded Spanish strings. Fix all i18n issues as part of this spec? Also: if anything requires deferred/soft deletion, it must follow the established account deletion pattern.

**Answer:** Yes, fix all hardcoded strings. The deferred/soft deletion pattern is a standing requirement — include if applicable.

**Q7:** What is explicitly OUT of scope?

**Answer:** User deferred to researcher. See Scope Boundaries below.

---

### Code Quality Assessment and Component Recommendations

Analysis of all components on the `feature/orders-admin-panel` branch against project conventions (feature-based architecture, server/client split, actions-only from components, types in `types/`, functions not classes, full i18n compliance).

#### Components to KEEP (as-is or with targeted fixes only)

- **`order-list-container.tsx`** — Excellent. Dual layout (row/grid), keyboard navigation with hotkeys, pagination via `ListPagination`, proper pattern usage throughout. Keep.
- **`order-list-fetcher.tsx`** — Good, but has one hardcoded Spanish error message (`"Error al cargar las órdenes..."`). Fix the i18n string and keep.
- **`order-filters.tsx`** — Strong: debounced search, mobile Drawer for filters, keyboard shortcuts (B = focus search, F = open filter), optimistic status updates, layout toggle. Keep. Extend with paymentStatus and channel filter controls.
- **`order-card-row.tsx`** — Very good: uses `BaseCard`, `DropDrawer` for mobile actions, expandable section for mobile-only data. No i18n issues. Keep.
- **`order-card-default.tsx`** — Clean grid card. Keep.
- **`order-lifecycle-status-select.tsx`** — Good reusable dropdown. Keep. The same pattern should be replicated to create `order-payment-status-select.tsx` and an `order-channel-select.tsx` for the new filters.
- **`order-detail-content.tsx`** — Clean Suspense orchestrator, correct server component. Keep.
- **`order-status-timeline.tsx`** — Complex but well-structured event-based timeline with synthetic past/future steps, deduplication, and expand/collapse. Keep.
- **`order-detail-customer.tsx`** — Excellent: uses `Item` component correctly, full i18n, conditional rendering. Keep.
- **`order-detail-items-list.tsx`** — Good grid layout with Framer Motion animations. Keep.
- **`order-detail-payments-list.tsx`** — Good: tracks multiple payments, "add payment" action gating based on order state. Keep.
- **`payment-card-row.tsx`** — Excellent pattern: uses `ConfirmDialog` for void payment (no `window.confirm`), conditional action visibility, metadata snapshot display. This is the target pattern for the cancel-order interaction too. Keep.
- **`order-detail-fulfillment.tsx`** — Good structure, conditional blue gradient for active state. Keep.
- **`fulfillment-card.tsx`** — Clean display with DELIVERY address, DIGITAL download count, notes. Keep. Extend with DIGITAL-specific display (digitalStatus badge).
- **`fulfillment-action-buttons.tsx`** — Good logic for PICKUP and DELIVERY flows, but missing handling for DIGITAL type and edge-case FulfillmentStatus values (AWAITING_STOCK, FAILED). Keep and extend.
- **`add-payment-dialog.tsx`** — Excellent: uses `Form` component with yup resolver, `Dialog responsive="drawer-mobile"`, proper schema validation. This is the gold standard for form dialogs in this feature. Keep.
- **`order-detail-summary.tsx`** — Good hero card with fulfillment visual banner, financial breakdown, refund action. Keep.
- **All fetcher components** (`*-fetcher.tsx`) — All follow the correct server-component/Suspense pattern. Keep.
- **`channel-badge.tsx`**, **`payment-status-badge.tsx`**, **`order-list-column-header.tsx`**, **`order-list-skeleton.tsx`** — Keep.

#### Components to REBUILD

- **`order-datasheet-card.tsx`** (+ `order-datasheet-fetcher.tsx`) — **REBUILD.**
  - Multiple hardcoded Spanish labels: `"Estado"`, `"PAGO"`, `"ÍTEMS"`, `"CLIENTE"`, `"CANAL"`, `"SUCURSAL"`, `"RETIRO"`, `"ENVÍO"`, `"Total"` — none use the translation system.
  - Cancel order uses `window.confirm` — violates the project's dialog patterns (see `payment-card-row.tsx` which uses `ConfirmDialog` correctly).
  - Also has a typo in the component name (`OrderDatashetCard` / `OrderDatashetFetcher` should be `OrderDatasheetCard` / `OrderDatasheetFetcher`).
  - The concept (compact quick-view + quick-action card, upper-right of the detail grid) is valid UX. Rebuild the component properly: full i18n, fix typo, extract cancel action into a new `CancelOrderDialog` component.

#### New Components to Create

- **`cancel-order-dialog.tsx`** — New destructive-confirm dialog with:
  - Optional cancellation reason text field
  - Stock return mode radio/select: "Restock all items", "Do not restock", "Select items to restock" (RESTOCK_ALL / NONE / RESTOCK_ITEMS). For this sprint, RESTOCK_ALL and NONE are sufficient; RESTOCK_ITEMS (selective) can be deferred.
  - Destructive variant confirm button
  - Should use `Dialog responsive="drawer-mobile"` following `add-payment-dialog.tsx` pattern
- **`order-payment-status-select.tsx`** — Filter dropdown for paymentStatus (mirrors `order-lifecycle-status-select.tsx` pattern)
- **`order-channel-select.tsx`** — Filter dropdown for channel (POS / STOREFRONT / All)

---

### DIGITAL Fulfillment Recommendation

**Sub-states:** `PENDING → AVAILABLE → DELIVERED → EXPIRED → REVOKED`

**Analysis of each state from admin perspective:**
- `PENDING` — Fulfillment created but download access not yet activated. This happens in manual digital-product workflows where the admin must explicitly release the file/code.
- `AVAILABLE` — Download link or access code is live. Customer can download. The system tracks `downloadCount` and `downloadLimit`.
- `DELIVERED` — Customer has completed the download. Auto-updated by system on download event. Read-only from admin.
- `EXPIRED` — Link/access has passed `expiresAt`. Auto-managed by the system. Admin can revoke but it's already expired.
- `REVOKED` — Admin manually terminated access. Terminal state (fraud, refund, etc.).

**Recommended admin actions:**
- If `digitalStatus === 'PENDING'`: Show **"Make available"** button → sets `digitalStatus: AVAILABLE` + `status: IN_PROGRESS`. This manually releases the download.
- If `digitalStatus === 'AVAILABLE' || 'DELIVERED'`: Show **"Revoke access"** button → sets `digitalStatus: REVOKED` + `status: CANCELLED`. Destructive, use `ConfirmDialog`.
- If `digitalStatus === 'EXPIRED' || 'REVOKED'` or `FulfillmentStatus === 'COMPLETED'`: No action buttons (terminal states). Show read-only status.

**Implementation:** Extend `fulfillment-action-buttons.tsx` with a third branch for `fulfillment.type === 'DIGITAL'`. The `updateOrderFulfillmentAction` already accepts `digitalStatus`, so no backend changes needed.

**DIGITAL display in `fulfillment-card.tsx`:** Already shows `downloadCount / downloadLimit`. Add `digitalStatus` as a badge (similar to how `deliveryStatus` / `pickupStatus` are shown).

---

### QUOTE Status Recommendation

**Analysis:**

`QUOTE` is the "presupuesto" state — a pre-order created without stock commitment or payment. Key characteristics:
- Has `quoteExpiresAt` field
- Items are visible but inventory is NOT reserved
- Can only originate from POS channel
- No existing action to convert `QUOTE → OPEN` exists in `features/sales/actions/`

**Recommended scope for this sprint:**
- QUOTE orders appear in the order list with their lifecycle badge (already works via `order-lifecycle-status-select.tsx`).
- QUOTE order detail view works as-is (all sections display correctly).
- **Cancel a quote:** Allow using the new `CancelOrderDialog` (same action: `cancelOrderAction`). The `isTerminal` check in existing components correctly prevents other actions when status is QUOTE.
- **Convert QUOTE → OPEN:** OUT OF SCOPE for this sprint. This would require a new backend action (`confirm-quote.action.ts` + service) to claim stock reservations and start payment collection. Defer to a future sprint.

**Required i18n addition:** Ensure QUOTE appears properly in filter labels and detail page (translations already exist for `lifecycleStatus.QUOTE`).

---

### Existing Code to Reference

**Similar Features Identified:**
- Feature: Payments Management — Path: `features/sales/components/order-detail/payment-card-row.tsx` — Gold-standard pattern for action gating + `ConfirmDialog` usage.
- Feature: Add Payment Dialog — Path: `features/sales/components/order-detail/add-payment-dialog.tsx` — Gold-standard for form dialogs (Form + yup + Dialog responsive).
- Feature: Cancel Account (deletion flow) — Path: `features/account/` — Reference for destructive action dialog pattern with reasoning fields.
- Feature: ConfirmDialog global component — Path: `features/global/components/dialog/confirm-dialog.tsx` — Use for non-form destructive confirmations (void payment already uses this).
- Feature: OrderLifecycleStatusSelect — Path: `features/sales/components/order-lifecycle-status-select.tsx` — Template for new filter select components.

---

## Visual Assets

### Files Provided:
No visual assets provided. Bash check of `agent-os/specs/2026-07-01-orders-admin-panel/planning/visuals/` returned no image files.

### Visual Insights:
No visual analysis available. Implementation should follow existing app UI patterns as seen in current components.

---

## Requirements Summary

### Functional Requirements

**Order List (`/stores/[subdomain]/orders`)**
- Display all store orders in a paginated list with two layout modes: row (table-style) and grid (card grid).
- Each row/card shows: sale number, customer name, lifecycle status badge, payment status badge, channel badge, total, date, fulfillment status, branch name.
- Filter by lifecycle status (OPEN, COMPLETED, CANCELLED, QUOTE, All).
- Filter by payment status (UNPAID, PARTIALLY_PAID, PAID, PARTIALLY_REFUNDED, REFUNDED, All).
- Filter by channel (POS, STOREFRONT, All).
- Filter by date range (placed at / created at).
- Full-text search by customer name and sale number.
- Sort by date (default: newest first).
- Keyboard shortcuts: B = focus search, F = open status filter, arrows = navigate list, Enter = open detail, I = print receipt, comma/period = previous/next page.
- Clicking a row or pressing Enter navigates to the order detail page.
- Empty state for no orders and filtered-no-results cases.

**Order Detail (`/stores/[subdomain]/orders/[orderId]`)**

The detail page is divided into sections rendered with Suspense:

1. **Timeline / Audit Trail** — Chronological event log from `OrderEvent`. Shows past events (CREATED, PAYMENT_UPDATED, FULFILLMENT_UPDATED, CANCELLED, REFUNDED, etc.) and pending future steps as greyed placeholders. Expandable/collapsible. No admin actions.

2. **Order Datasheet Card** (upper-right, rebuilt) — Compact quick-view with:
   - Sale number and total
   - Status grid: lifecycle status, payment status, fulfillment status, item count, customer name, channel, branch
   - Actions: Print receipt (link to print page), Cancel order (opens `CancelOrderDialog`)
   - Cancel action hidden when order is in a terminal state (COMPLETED or CANCELLED)
   - All labels must be i18n-compliant (no hardcoded strings)

3. **Order Summary Hero Card** (left column) — Visual fulfillment banner (icon + label), order meta (number, channel, branch, date), fulfillment + items summary, customer info, financial breakdown (subtotal, discount, tax, shipping, total, paid). Refund button in footer when refundable amount > 0.

4. **Payments Section** — List of `OrderPayment` records. For each payment:
   - Shows method icon, method label, date, optional metadata snapshot (alias, MP alias, payment link, reference), amount, status badge.
   - Action: "Void payment" (CAPTURED non-MercadoPago payments on non-terminal orders) via `ConfirmDialog`.
   - Action: "Change payment method" (CAPTURED non-MercadoPago payments on non-CANCELLED orders) via `ChangePaymentMethodDialog`.
   - Footer: "Add payment" button when order is not terminal and not fully paid (respects `multiplePaymentsEnabled` setting).

5. **Fulfillment Section** — Display of `OrderFulfillment` record(s). For each fulfillment, shows type-specific info:
   - PICKUP: branch, scheduledFor, pickupNotes
   - DELIVERY: address, carrier, trackingNumber, deliveryNotes, deliveryStatus
   - DIGITAL: digitalStatus badge, downloadCount / downloadLimit
   - Action buttons (see Fulfillment State Machine below)

6. **Items List** — All `OrderItem` records in a grid: product thumbnail link, SKU, quantity, unit price, line total. Mobile shows compact card, desktop shows column headers.

7. **Keyboard Shortcuts** — R = open refund dialog, P = open add-payment dialog, E = open dispatch dialog, Escape = navigate back to orders list.

**Fulfillment State Machine Actions:**

| Type | Condition | Action |
|---|---|---|
| PICKUP | status IN (PENDING, IN_PROGRESS) AND pickupStatus IN (IN_PREPARATION, null) | "Mark ready for pickup" → pickupStatus: READY_FOR_PICKUP |
| PICKUP | pickupStatus = READY_FOR_PICKUP | "Mark as picked up" (→ COMPLETED) AND "Not ready yet" (→ back to IN_PREPARATION) |
| PICKUP | status IN (PENDING, IN_PROGRESS) | "Already picked up" (direct → COMPLETED) |
| DELIVERY | status IN (PENDING, AWAITING_STOCK) | "Dispatch shipment" → opens `DispatchDialog` (carrier + tracking required) |
| DELIVERY | deliveryStatus = IN_TRANSIT | "Mark as delivered" → deliveryStatus: DELIVERED + status: COMPLETED |
| DIGITAL | digitalStatus = PENDING | "Make available" → digitalStatus: AVAILABLE + status: IN_PROGRESS |
| DIGITAL | digitalStatus IN (AVAILABLE, DELIVERED) | "Revoke access" → digitalStatus: REVOKED + status: CANCELLED (via ConfirmDialog) |
| Any | status = COMPLETED OR CANCELLED | No action buttons |

**Cancel Order Dialog (`CancelOrderDialog`)**
- Triggered from the Datasheet Card (all orders) and the order list context menu (deferred: only from detail page in this sprint).
- Fields:
  - Reason text (optional, free text)
  - Stock return mode: "Restock all items" (RESTOCK_ALL) / "Do not restock" (NONE) — RESTOCK_ITEMS (selective) is deferred.
- Confirm button is destructive variant.
- On success: `router.refresh()` to reload the detail page.
- Available for OPEN and QUOTE orders; hidden for COMPLETED and CANCELLED.
- Uses `Dialog responsive="drawer-mobile"` (matches project's Dialog + Drawer-on-mobile pattern).

**Print Page (`/stores/[subdomain]/orders/[orderId]/print`)**
- Already exists; no changes in scope.

**QUOTE Orders**
- Visible in list and detail views.
- Can be cancelled via `CancelOrderDialog`.
- Cannot be converted to OPEN (deferred: no backend action exists yet).
- Fulfillment and payment actions are hidden for QUOTE status (already handled by `isTerminal`-like checks).

### Reusability Opportunities

- `ConfirmDialog` at `features/global/components/dialog/confirm-dialog.tsx` — use for all single-confirm destructive actions (void payment already does this; cancel order should follow).
- `Dialog responsive="drawer-mobile"` pattern from `add-payment-dialog.tsx` — use for `CancelOrderDialog` (which has a form field for reason + select for stock mode).
- `Form` component with yup resolver — use in `CancelOrderDialog` for the form fields (reason + stock mode selection).
- `OrderLifecycleStatusSelect` — template for `OrderPaymentStatusSelect` and `OrderChannelSelect` new filter components.
- `useQueryStates` (nuqs) pattern in `order-filters.tsx` — extend to add paymentStatus, channel, dateFrom, dateTo params.
- `paymentBadgeVariant` util — already maps paymentStatus to badge variant; use in new payment-status filter select.

### Soft/Deferred Deletion Applicability

The account deletion pattern (30-day deferred deletion with pg_cron) does NOT apply to order cancellation. An order's `CANCELLED` lifecycle status is already non-destructive (data is preserved, the record is never deleted). Cancel order is an immediate status transition, not a scheduled deletion. No new deferred-deletion logic is needed for orders.

### Scope Boundaries

**In Scope:**
- Order list page with comprehensive filters (lifecycleStatus, paymentStatus, channel, date range, text search)
- Order detail page: all sections (timeline, datasheet, summary, payments, fulfillment, items)
- Cancel order dialog (reason + stock return mode)
- DIGITAL fulfillment action buttons ("Make available", "Revoke access")
- QUOTE order display and cancellation
- Rebuilding `order-datasheet-card.tsx` with full i18n and proper dialog patterns
- Fixing all hardcoded Spanish strings (i18n compliance across all orders components)
- New filter components: `OrderPaymentStatusSelect`, `OrderChannelSelect`
- Extending `order-filters.tsx` with new filter params (paymentStatus, channel, dateFrom, dateTo)
- Tests for new logic (cancel dialog, DIGITAL fulfillment buttons, new filters)

**Out of Scope:**
- Bulk actions (select multiple orders, batch cancel, batch status change)
- Converting QUOTE → OPEN (requires new backend action; deferred to future sprint)
- RESTOCK_ITEMS selective restocking (individual item selection during cancel; complex UX; deferred)
- AWAITING_STOCK and FAILED fulfillment status handling (pre-sales edge cases; deferred)
- Order chat / messaging between store and customer (separate feature)
- CSV / PDF export of order list
- Editing orders (changing items, prices, or quantities after creation)
- Adding / editing internal notes from the admin panel (internalNotes field is read-only in this sprint)
- Employee assignment to orders (deferred to employees feature)
- Analytics and reporting (separate analytics feature)
- Customer-facing order history (`/s/[subdomain]/my-orders` — separate spec)

### Technical Considerations

- All new components must use `useTranslations` — no hardcoded UI strings.
- Cancel order must use `Dialog responsive="drawer-mobile"` + yup form (reason optional + stock mode required).
- New filter selects (`OrderPaymentStatusSelect`, `OrderChannelSelect`) should follow the exact component structure of `OrderLifecycleStatusSelect`.
- Filter state in `order-filters.tsx` uses nuqs `useQueryStates` — extend with `paymentStatus`, `channel`, `dateFrom`, `dateTo` params (all shallow: false to trigger server re-fetch).
- `GetOrdersFilters` type in `order-listing.types.ts` already has `lifecycleStatus` and `channel` params; the data layer (`get-store-orders-paginated.data.ts`) must be verified/extended to support `paymentStatus` and `dateFrom`/`dateTo` filtering.
- `order-datasheet-card.tsx` rebuild: fix typo (`Datashet` → `Datasheet`) in both the file name and component name, update the fetcher accordingly.
- Fulfillment action buttons for DIGITAL type should extend `fulfillment-action-buttons.tsx` without restructuring — add a third `if (fulfillment.type === 'DIGITAL')` branch following the existing PICKUP/DELIVERY pattern.
- DIGITAL status in `fulfillment-card.tsx`: add `digitalStatus` badge alongside the download count (parallel to how `pickupStatus` shows in the fulfillment card).
- All toast messages for new actions must use `safeTranslate`/`translateMessageKey` pattern (see `fulfillment-action-buttons.tsx` for reference).
- The `order-list-fetcher.tsx` error state must use `useTranslations` (or server-side `getTranslations`) instead of hardcoded Spanish text.
