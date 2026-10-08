# Specification: Product Expiry (Vencimiento por Lote/Variante)

## Goal

Enable merchants to track expiration dates for product inventory at the batch level, receive in-app alerts when batches are near-expiry or expired, and manage batch write-off outcomes through a role-gated adjustment workflow with an immutable audit trail.

## User Stories

- As a merchant (owner/admin), I want to register inventory batches with expiry dates per product/variant/branch so that I can monitor which stock is approaching expiration before it causes financial losses.
- As a cashier, I want to see a non-blocking warning on POS item lines when a product's nearest-expiry batch is expired or near-expiry so that I am informed without being blocked from completing the sale.
- As an employee, I want to flag a problematic batch for review, and as an owner/admin I want to confirm the outcome (loss, supplier claim, or renewal) so that write-offs are traceable and approved by the right authority.

## Specific Requirements

**Product-level expiry opt-in**
- Add `tracksExpiry: Boolean @default(false)` to the `Product` Prisma model.
- Add `expiryAlertDaysOverride: Int?` (nullable) to the `Product` model; when set, it overrides the store-level threshold for that product.
- Both fields are editable from the product identity/settings card in the admin detail page — no new page required for this toggle.
- Only when `tracksExpiry` is true does the "Lotes y Vencimientos" tab appear on the product/variant admin detail page.

**ProductBatch model**
- New Prisma model `ProductBatch` with fields: `id`, `storeId`, `productId`, `variantId` (nullable), `branchId`, `batchCode` (optional String), `quantity` (Int), `expiryDate` (DateTime), `receivedAt` (DateTime), `createdAt`, `updatedAt`.
- A product/variant/branch combination may have multiple active `ProductBatch` rows — no uniqueness constraint on the combination.
- `quantity` must be >= 0; a batch with `quantity = 0` is considered exhausted but is NOT deleted (kept for audit continuity).
- All Prisma relations: `ProductBatch` belongs to `Product` (required), `Variant` (optional), `Branch` (required), `Store` (required).

**StoreAlertSettings extension**
- Add `expiryAlertDaysThreshold: Int @default(7)` to the existing `StoreAlertSettings` model (already used by `get-alert-settings.data.ts` in `features/stores/data/`).
- The effective threshold for a product is: `product.expiryAlertDaysOverride ?? storeAlertSettings.expiryAlertDaysThreshold`.
- Expose this new field in the existing alert settings UI panel (store settings page) as an integer input with a reasonable min of 1 and max of 90.

**Expiry status classification**
- Computed at read time (never stored): compare `batch.expiryDate` against `today` using the effective threshold.
- `EXPIRED`: `expiryDate < today`.
- `NEAR_EXPIRY`: `today <= expiryDate <= today + effectiveThresholdDays`.
- `OK`: `expiryDate > today + effectiveThresholdDays`.
- In admin UI, render `EXPIRED` with `variant="danger"` badge ("Vencido"), `NEAR_EXPIRY` with `variant="warning"` badge ("Próximo a vencer"), and `OK` with `variant="success"` badge ("Vigente") — all using the existing `Badge` component in `features/global/components/badge/`.

**Global Operations View (`/stores/[subdomain]/operations/expiry`)**
- RSC page protected by `requireAuth()` + `getStoreAccessContextData()`; accessible to owners and employees with `can_manage_stock`.
- Table of all `ProductBatch` rows for the store, showing: product name, variant name, branch name, batchCode, quantity, expiryDate, receivedAt, computed status badge.
- URL-state filters via nuqs: `status` (ALL | EXPIRED | NEAR_EXPIRY | OK), `branchId`, `categoryId`, `page`.
- Each batch row renders a `BatchRowActions` dropdown following the `sale-event-row-actions.tsx` pattern: employees see "Reportar para revisión"; owners/admins see both "Reportar para revisión" and "Registrar baja".
- Empty state and loading skeleton follow the same visual pattern as the sale-events list page.

**"Lotes y Vencimientos" tab (product/variant detail page)**
- Extend `ProductAdminDetailTabs` (in `features/products/components/admin-detail/product-admin-detail-tabs.tsx`) to conditionally render a new "Lotes y Vencimientos" tab when `product.tracksExpiry === true`.
- Tab content: list of `ProductBatch` rows scoped to the current product (and optionally variantId), with status badges and row actions.
- Inline "Agregar lote" button opens a `CreateBatchDialog` (Dialog on desktop, bottom drawer on mobile) with fields: batchCode (optional), quantity (required, positive integer), expiryDate (required date picker), receivedAt (required, defaults to today).
- Row actions follow the same role-gating as the global operations view.

**BatchAdjustment model and adjustment flow**
- New Prisma model `BatchAdjustment` with fields: `id`, `batchId` (FK to `ProductBatch`), `type` (enum `BatchAdjustmentType`: `PERDIDA_TOTAL | RECLAMO_PROVEEDOR | RENOVADO`), `status` (enum `BatchAdjustmentStatus`: `PENDING | APPROVED`), `reportedById` (FK to `User`), `approvedById` (nullable FK to `User`), `reason` (String, required), `costAmount` (Decimal, nullable — for `PERDIDA_TOTAL`), `newBatchId` (nullable FK to `ProductBatch` — for `RENOVADO`), `createdAt`, `approvedAt` (nullable).
- Employees call `reportBatchForReviewAction`; this creates a `BatchAdjustment` with `status = PENDING`.
- Owners/admins call `approveBatchAdjustmentAction`; this sets `status = APPROVED`, records `approvedById` + `approvedAt`, and executes the side-effects: `PERDIDA_TOTAL` zeros the batch quantity; `RECLAMO_PROVEEDOR` marks the batch with a `PENDING_CREDIT` holding status (add `holdStatus` enum field to `ProductBatch`); `RENOVADO` closes the original batch and creates a new replacement `ProductBatch`, linking both via `newBatchId`.
- Role check in `approveBatchAdjustmentAction`: throw if `!accessContext.isOwner && !accessContext.permissions?.can_manage_stock`.
- `BatchAdjustment` records are never deleted or updated after approval — immutable audit log by design.

**Automatic FIFO inventory deduction**
- Implement a `deductBatchInventoryFifo` utility function in `features/product-expiry/utils/` that accepts `(variantId, branchId, quantityToDeduct, tx: PrismaTransactionClient)`.
- FIFO order: sort active batches (quantity > 0, no `PENDING_CREDIT` holdStatus) by `expiryDate ASC`, then deduct from each until the total is satisfied.
- Call this utility from `pos-order-transaction.service.ts` inside the existing Prisma transaction, replacing or supplementing the current `variantInventory` deduction for products where `tracksExpiry = true`.
- Must be transactional to prevent race conditions on concurrent POS sales; relies on the existing `PrismaTransactionClient` type from `features/global/types`.

**POS warning banner**
- When building the POS cart item list, query the nearest-expiry active batch for each item's variantId + branchId.
- If the nearest batch is `EXPIRED` or `NEAR_EXPIRY`, render an inline non-blocking warning chip below the item line in the POS checkout form.
- Warning copy uses rioplatense voseo: "Este producto está vencido — verificá antes de vender." / "Este producto vence pronto — controlá el lote."
- The cashier can dismiss the warning per-item or proceed to checkout normally — no blocking behavior.
- Warning state is client-side only (derived from data fetched on cart load); no server interaction required for dismissal.

**i18n and constants**
- Create `features/product-expiry/constants/messages.ts` following the exact same structure as `features/sale-events/constants/messages.ts` with `PRODUCT_EXPIRY_SUCCESS_MESSAGES` and `PRODUCT_EXPIRY_ERROR_MESSAGES` objects containing next-intl key strings.
- All new UI strings added to `messages/es.json` (rioplatense voseo: "registrá", "seleccioná", "confirmá", "revisá") and `messages/en.json`.
- The `BatchAdjustmentType` enum values displayed in the UI use human-readable labels from i18n keys, not raw enum strings.

## Visual Design

No visual assets provided.

## Existing Code to Leverage

**`features/sale-events/` — full feature as structural template**
- Mirror the folder layout: `actions/`, `components/`, `constants/`, `data/`, `schemas/`, `services/`, `types/`, `utils/` under `features/product-expiry/`.
- `sale-event-row-actions.tsx` is the direct model for `batch-row-actions.tsx` — DropdownMenu with role-conditional items, `useTransition` for async actions, toast feedback.
- `create-sale-event-dialog.tsx` / `edit-sale-event-dialog.tsx` are the direct model for `create-batch-dialog.tsx` / `report-batch-dialog.tsx` / `approve-adjustment-dialog.tsx` — Dialog + responsive drawer pattern, form + DialogFooter buttons.
- `constants/messages.ts` is the direct model for the feature's message constants file.

**`features/products/components/admin-detail/product-admin-detail-tabs.tsx` — tab extension point**
- The existing Tabs component is the mount point for the new "Lotes y Vencimientos" tab.
- The tab must only be rendered when `product.tracksExpiry === true`; it receives a server-rendered content slot (RSC + Suspense) from the parent page, matching the existing `variantsContent` slot pattern.

**`features/global/components/badge/` — status badge rendering**
- `badge-variants.ts` already exposes `variant="danger"` (red), `variant="warning"` (yellow), `variant="success"` (green) — use these directly for EXPIRED / NEAR_EXPIRY / OK status chips with no new CSS.

**`features/stores/data/get-alert-settings.data.ts` — settings extension**
- `StoreAlertSettings` is already upserted via this data function. Extend the `ALERT_SELECT` const to include the new `expiryAlertDaysThreshold` field after migration; no new data file needed for reading this setting.

**`features/sales/services/pos-order-transaction.service.ts` — FIFO deduction integration point**
- The existing `PrismaTransactionClient` pattern and the `addOrderPaymentData` step are the insertion point for calling `deductBatchInventoryFifo`; the utility must accept the same transaction client `tx` to remain within the same atomic operation.

## Out of Scope

- Manual batch selection by cashier during POS checkout.
- Automatic product hiding or de-listing from the Storefront when a batch expires.
- Full supplier traceability: RNE-RNPA registration, supplier master record management.
- Automatic creation of SaleEvents (promotional campaigns) triggered by expiry.
- Push notifications or email alerts for expiry — alerts are in-app (operations view + dashboard badge) only.
- PDF or CSV export of expiry reports.
- Scheduled background jobs or cron tasks for expiry detection — status is computed on query/page load.
- Bulk batch import via CSV.
