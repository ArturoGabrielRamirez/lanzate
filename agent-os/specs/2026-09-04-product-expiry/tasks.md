# Task Breakdown: Product Expiry (Vencimiento por Lote/Variante)

## Overview
Total Task Groups: 10
Total Tasks: 10 (parent) + ~58 sub-tasks

## Task List

---

### Database Layer

#### Task Group 1: Prisma Schema & Migration
**Dependencies:** None

- [x] 1.0 Complete database schema changes and migration
  - [x] 1.1 Add `tracksExpiry` and `expiryAlertDaysOverride` fields to the `Product` model in `prisma/schema.prisma`
    - `tracksExpiry Boolean @default(false)`
    - `expiryAlertDaysOverride Int?`
  - [x] 1.2 Add `expiryAlertDaysThreshold Int @default(7)` field to the existing `StoreAlertSettings` model
  - [x] 1.3 Add `BatchAdjustmentType` and `BatchAdjustmentStatus` enums to `prisma/schema.prisma`
    - `BatchAdjustmentType`: `PERDIDA_TOTAL | RECLAMO_PROVEEDOR | RENOVADO`
    - `BatchAdjustmentStatus`: `PENDING | APPROVED`
  - [x] 1.4 Add `ProductBatch` model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `storeId`, `productId`, `variantId` (nullable), `branchId`, `batchCode` (optional String), `quantity` (Int, min 0), `holdStatus` (nullable enum `BatchHoldStatus`: `PENDING_CREDIT`), `expiryDate` (DateTime), `receivedAt` (DateTime), `createdAt`, `updatedAt`
    - Relations: belongs to `Store`, `Product`, `Variant` (optional), `Branch`
    - Add indexes on `storeId`, `productId`, `variantId`, `branchId`, `expiryDate`
    - `@@map("product_batches")`
    - No uniqueness constraint on `(productId, variantId, branchId)` — multiple active rows allowed
  - [x] 1.5 Add `BatchAdjustment` model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `batchId` (FK to `ProductBatch`), `type` (BatchAdjustmentType), `status` (BatchAdjustmentStatus, `@default(PENDING)`), `reportedById` (FK to `User`), `approvedById` (nullable FK to `User`), `reason` (String), `costAmount` (Decimal, nullable), `newBatchId` (nullable FK to `ProductBatch`), `createdAt`, `approvedAt` (nullable DateTime)
    - Relations: belongs to `ProductBatch`, `User` (reportedBy), `User` (approvedBy, optional), `ProductBatch` (newBatch, optional)
    - Add indexes on `batchId`, `reportedById`, `status`
    - `@@map("batch_adjustments")`
  - [x] 1.6 Generate the Prisma migration (do NOT run it — show output and wait for user approval)
    - Command: `bunx prisma migrate dev --create-only --name add_product_expiry_batches`
    - Review the generated SQL to confirm all new tables, columns, indexes, and FK constraints are correct
  - [x] 1.7 After user approves, apply migration and regenerate types
    - `bunx prisma migrate dev`
    - `bunx prisma generate`

**Acceptance Criteria:**
- `schema.prisma` contains `ProductBatch`, `BatchAdjustment`, `BatchAdjustmentType`, `BatchAdjustmentStatus`, and `BatchHoldStatus` enums
- `Product` model has `tracksExpiry` and `expiryAlertDaysOverride` fields
- `StoreAlertSettings` model has `expiryAlertDaysThreshold` field
- Migration SQL is reviewed, applied, and Prisma client types are regenerated

---

### Backend Foundation

#### Task Group 2: Feature Scaffold, Core Types & Utils
**Dependencies:** Task Group 1

- [x] 2.0 Scaffold `features/product-expiry/` folder and establish core types, constants, schemas, and expiry status utility
  - [x] 2.1 Write 2-4 focused tests for the `deriveExpiryStatus` utility
    - Test: batch `expiryDate` in the past → `EXPIRED`
    - Test: batch `expiryDate` within threshold window → `NEAR_EXPIRY`
    - Test: batch `expiryDate` beyond threshold → `OK`
    - Test: boundary — `expiryDate` exactly equals `today + effectiveThresholdDays` → `NEAR_EXPIRY`
    - File: `features/product-expiry/__tests__/derive-expiry-status.test.ts`
  - [x] 2.2 Create feature folder structure with barrel index files
    - `features/product-expiry/actions/index.ts`
    - `features/product-expiry/components/index.ts`
    - `features/product-expiry/constants/index.ts`
    - `features/product-expiry/data/index.ts`
    - `features/product-expiry/schemas/index.ts`
    - `features/product-expiry/services/index.ts`
    - `features/product-expiry/types/index.ts`
    - `features/product-expiry/utils/index.ts`
    - `features/product-expiry/__tests__/` (directory)
  - [x] 2.3 Create `features/product-expiry/constants/messages.ts`
    - Follow the pattern from `features/sale-events/constants/messages.ts`
    - `PRODUCT_EXPIRY_SUCCESS_MESSAGES`: `BATCH_CREATED`, `BATCH_REPORTED`, `BATCH_ADJUSTMENT_APPROVED`
    - `PRODUCT_EXPIRY_ERROR_MESSAGES`: `UNAUTHORIZED`, `BATCH_NOT_FOUND`, `ADJUSTMENT_NOT_FOUND`, `BATCH_ALREADY_APPROVED`, `CREATE_FAILED`, `ACTION_FAILED`
  - [x] 2.4 Create `features/product-expiry/types/product-expiry.types.ts`
    - Re-export Prisma types: `ProductBatch`, `BatchAdjustment`, `BatchAdjustmentType`, `BatchAdjustmentStatus`, `BatchHoldStatus`
    - `ExpiryStatus` union type: `'EXPIRED' | 'NEAR_EXPIRY' | 'OK'`
    - `ProductBatchWithStatus` — extends `ProductBatch` with `expiryStatus: ExpiryStatus`
    - `ProductBatchWithRelations` — `Prisma.ProductBatchGetPayload<{ include: { product: true; variant: true; branch: true } }>`
    - `ProductBatchRow` — combined type for table display (relations + computed status)
    - Component prop types: `BatchRowActionsProps`, `CreateBatchDialogProps`, `BatchTableProps`, `BatchFiltersProps`, `BatchTabContentProps`
  - [x] 2.5 Create `features/product-expiry/utils/derive-expiry-status.ts`
    - Pure function: `deriveExpiryStatus(expiryDate: Date, effectiveThresholdDays: number): ExpiryStatus`
    - `EXPIRED` when `expiryDate < today`
    - `NEAR_EXPIRY` when `today <= expiryDate <= today + effectiveThresholdDays`
    - `OK` when `expiryDate > today + effectiveThresholdDays`
    - Include JSDoc comment block explaining evaluation logic (follow `derive-sale-event-display-status.ts` commenting style)
  - [x] 2.6 Create Yup schemas in `features/product-expiry/schemas/product-expiry.schema.ts`
    - `createBatchSchema`: `batchCode` (optional string), `quantity` (required positive integer), `expiryDate` (required date), `receivedAt` (required date, defaults to today), `branchId` (required string)
    - `reportBatchSchema`: `batchId` (required string), `type` (required BatchAdjustmentType enum), `reason` (required string, min 5 chars), `costAmount` (optional positive decimal — required when type is PERDIDA_TOTAL)
    - `approveBatchAdjustmentSchema`: `adjustmentId` (required string)
    - Export inferred types: `CreateBatchInput`, `ReportBatchInput`, `ApproveBatchAdjustmentInput`
  - [x] 2.7 Add skeleton i18n keys to `messages/es.json` and `messages/en.json`
    - Namespace: `store.productExpiry.*`
    - Include keys for: page title, table column headers, status badge labels (Vencido, Próximo a vencer, Vigente), action labels, dialog titles, form field labels and validation messages
    - Use rioplatense voseo for all imperative strings in `es.json` (e.g., "Registrá", "Reportá")
  - [x] 2.8 Verify the `deriveExpiryStatus` tests pass
    - Run ONLY the 2-4 tests written in 2.1

**Acceptance Criteria:**
- The 2-4 tests from 2.1 pass
- Folder scaffold is in place with barrel index files
- `deriveExpiryStatus` utility correctly classifies all three statuses at boundary conditions
- Yup schemas export inferred TypeScript types
- All i18n keys added to both locale files

---

### Backend — Batch Data & Service Layer

#### Task Group 3: ProductBatch CRUD — Data, Services & Actions
**Dependencies:** Task Groups 1 & 2

- [x] 3.0 Implement the full data/service/action layer for ProductBatch management
  - [x] 3.1 Write 3-5 focused tests for ProductBatch service layer
    - Test: `createBatchService` creates a batch and returns it with computed `expiryStatus`
    - Test: `getBatchesByStoreService` returns batches sorted with EXPIRED first, then NEAR_EXPIRY, then OK
    - Test: `getBatchesByProductService` filters correctly by productId
    - Test: effective threshold uses product override when set, falls back to store default
    - File: `features/product-expiry/__tests__/product-batch.service.test.ts`
  - [x] 3.2 Create data functions in `features/product-expiry/data/`
    - `create-batch.data.ts` — `createBatchData(input)`: creates ProductBatch row
    - `get-batches-by-product.data.ts` — `getBatchesByProductData({ productId, variantId?, storeId })`: returns all batches for a product/variant
    - `get-batches-by-store.data.ts` — `getBatchesByStoreData({ storeId, filters: { status?, branchId?, categoryId?, page } })`: paginated query with optional filters
    - `get-nearest-expiry-batch.data.ts` — `getNearestExpiryBatchData({ variantId, branchId })`: returns the single active batch with earliest `expiryDate`
    - All data functions import `prisma` from `@/features/core`
  - [x] 3.3 Create service functions in `features/product-expiry/services/`
    - `create-batch.service.ts` — validates store/product/branch belong together; calls `createBatchData`; returns batch with computed `expiryStatus` using `deriveExpiryStatus`
    - `get-batches-by-product.service.ts` — fetches batches, resolves effective threshold (`product.expiryAlertDaysOverride ?? storeAlertSettings.expiryAlertDaysThreshold`), appends `expiryStatus` to each batch
    - `get-batches-by-store.service.ts` — same threshold resolution for store-level view; supports pagination
  - [x] 3.4 Create server actions in `features/product-expiry/actions/`
    - `create-batch.action.ts` — validates with `createBatchSchema`, calls `createBatchService`, revalidates product and operations pages
    - `get-batches-by-product.action.ts` — calls `getBatchesByProductService`, returns `ProductBatchRow[]`
    - `get-batches-by-store.action.ts` — calls `getBatchesByStoreService`, returns paginated `ProductBatchRow[]`
    - `get-nearest-expiry-batch.action.ts` — calls `getNearestExpiryBatchData`, appends `expiryStatus` — used by POS warning
    - All actions use `actionWrapper` from `@/features/core`
  - [x] 3.5 Extend the existing StoreAlertSettings layer for `expiryAlertDaysThreshold`
    - `features/stores/data/upsert-alert-settings.data.ts` — include `expiryAlertDaysThreshold` in upsert payload
    - `features/stores/data/get-alert-settings.data.ts` — confirm `expiryAlertDaysThreshold` is selected (it will be after migration)
    - `features/stores/schemas/` — extend alert settings Yup schema to include `expiryAlertDaysThreshold` (integer, min 1, max 90)
    - `features/stores/actions/update-store-alert-settings.action.ts` — include new field in validated payload
    - `features/stores/types/alert-settings.types.ts` — add `expiryAlertDaysThreshold` to `AlertFormState`
  - [x] 3.6 Verify ProductBatch service tests pass
    - Run ONLY the 3-5 tests written in 3.1

**Acceptance Criteria:**
- The 3-5 tests from 3.1 pass
- `createBatchAction` returns a batch with a computed `expiryStatus`
- `getBatchesByStoreAction` supports all nuqs-compatible filter params
- Store alert settings layer correctly persists and reads `expiryAlertDaysThreshold`

---

### Backend — Adjustment Flow

#### Task Group 4: BatchAdjustment — Report, Approve & Side-Effects
**Dependencies:** Task Group 3

- [x] 4.0 Implement the batch adjustment workflow with role enforcement and immutable audit trail
  - [x] 4.1 Write 3-5 focused tests for the adjustment service layer
    - Test: `reportBatchForReviewService` creates a `PENDING` adjustment record
    - Test: `approveBatchAdjustmentService` with `PERDIDA_TOTAL` zeroes batch quantity
    - Test: `approveBatchAdjustmentService` with `RECLAMO_PROVEEDOR` sets `holdStatus = PENDING_CREDIT`
    - Test: `approveBatchAdjustmentService` throws when adjustment already `APPROVED` (immutability)
    - Test: approval sets `approvedAt` and `approvedById` on the adjustment record
    - File: `features/product-expiry/__tests__/batch-adjustment.service.test.ts`
  - [x] 4.2 Create data functions in `features/product-expiry/data/`
    - `create-batch-adjustment.data.ts` — `createBatchAdjustmentData(input)`: creates `BatchAdjustment` with `status: PENDING`
    - `approve-batch-adjustment.data.ts` — `approveBatchAdjustmentData({ adjustmentId, approvedById, approvedAt })`: sets `status: APPROVED`, `approvedById`, `approvedAt` in a single update
    - `get-batch-adjustment.data.ts` — `getBatchAdjustmentData(id)`: returns adjustment with its related batch
    - `update-batch-quantity.data.ts` — `updateBatchQuantityData({ batchId, quantity }, tx)`: updates batch quantity (accepts optional Prisma transaction client)
    - `update-batch-hold-status.data.ts` — `updateBatchHoldStatusData({ batchId, holdStatus }, tx)`: sets holdStatus on a batch
  - [x] 4.3 Create service functions in `features/product-expiry/services/`
    - `report-batch-for-review.service.ts` — role check (any authenticated store member with `can_manage_stock` or owner/admin), calls `createBatchAdjustmentData`, returns created adjustment
    - `approve-batch-adjustment.service.ts` — role check (owner or admin only); loads adjustment + batch; throws if already APPROVED; runs side-effects inside a Prisma transaction:
      - `PERDIDA_TOTAL`: calls `updateBatchQuantityData({ batchId, quantity: 0 }, tx)`
      - `RECLAMO_PROVEEDOR`: calls `updateBatchHoldStatusData({ batchId, holdStatus: 'PENDING_CREDIT' }, tx)`
      - `RENOVADO`: calls `updateBatchQuantityData({ originalBatchId, quantity: 0 }, tx)` and `createBatchData(newBatch, tx)`, stores new batch ID in `newBatchId`
      - Calls `approveBatchAdjustmentData` at end of transaction
  - [x] 4.4 Create server actions in `features/product-expiry/actions/`
    - `report-batch-for-review.action.ts` — validates with `reportBatchSchema`, calls `reportBatchForReviewService`, revalidates batch list pages
    - `approve-batch-adjustment.action.ts` — validates with `approveBatchAdjustmentSchema`, calls `approveBatchAdjustmentService`, revalidates batch list and product detail pages
    - Both use `actionWrapper` from `@/features/core`
  - [x] 4.5 Verify adjustment service tests pass
    - Run ONLY the 3-5 tests written in 4.1

**Acceptance Criteria:**
- The 3-5 tests from 4.1 pass
- Adjustment records cannot be re-approved after already being `APPROVED`
- All three `BatchAdjustmentType` side-effects execute correctly inside a Prisma transaction
- Role enforcement is applied at the service layer for both report and approve operations

---

### Backend — FIFO Utility & POS Integration

#### Task Group 5: FIFO Deduction Utility & POS Order Integration
**Dependencies:** Task Groups 3 & 4

- [x] 5.0 Implement FIFO batch deduction utility and integrate it into the POS order transaction
  - [x] 5.1 Write 3-4 focused tests for the FIFO utility
    - Test: deducts from the batch with the earliest `expiryDate` first (FIFO)
    - Test: spans across multiple batches when a single batch has insufficient quantity
    - Test: skips batches with `holdStatus = PENDING_CREDIT`
    - Test: throws when total available quantity across all active batches is less than `quantityToDeduct`
    - File: `features/product-expiry/__tests__/deduct-batch-inventory-fifo.test.ts`
  - [x] 5.2 Create `features/product-expiry/utils/deduct-batch-inventory-fifo.ts`
    - Signature: `deductBatchInventoryFifo(params: { variantId: string; branchId: string; quantityToDeduct: number; tx: PrismaTransactionClient }): Promise<void>`
    - Query active batches (`quantity > 0`, `holdStatus IS NULL`) sorted by `expiryDate ASC`
    - Iterate batches, deduct quantity greedily; call `updateBatchQuantityData` per affected batch inside the provided transaction
    - Throw a named error (`InsufficientBatchStockError`) when available total < `quantityToDeduct`
  - [x] 5.3 Integrate FIFO deduction into `features/sales/services/pos-order-transaction.service.ts`
    - After the existing inventory deduction logic, check if `variant.product.tracksExpiry === true`
    - If true, call `deductBatchInventoryFifo({ variantId, branchId, quantityToDeduct, tx })` within the existing Prisma transaction
    - Handle `InsufficientBatchStockError` gracefully — log a warning but do NOT block the POS sale (batches may be out of sync with general inventory)
    - Import `deductBatchInventoryFifo` from `@/features/product-expiry/utils`
  - [x] 5.4 Verify FIFO utility tests pass
    - Run ONLY the 3-4 tests written in 5.1

**Acceptance Criteria:**
- The 3-4 tests from 5.1 pass
- FIFO deduction runs inside the existing POS Prisma transaction (no new transaction created)
- `InsufficientBatchStockError` does not block a POS sale — it is handled as a non-fatal warning
- Batches with `holdStatus = PENDING_CREDIT` are excluded from FIFO selection

---

### Settings UI Extension

#### Task Group 6: Store Alert Settings — Expiry Threshold Field
**Dependencies:** Task Group 3 (stores layer extension from 3.5)

- [x] 6.0 Extend the existing alert settings UI panel with the `expiryAlertDaysThreshold` input
  - [x] 6.1 Write 2 focused tests for the extended alert settings form behavior
    - Test: form state includes `expiryAlertDaysThreshold` and sends it on save
    - Test: input rejects values outside 1-90 range
    - File: `features/stores/__tests__/alert-settings-expiry.test.ts`
  - [x] 6.2 Extend `features/stores/types/alert-settings.types.ts`
    - Add `expiryAlertDaysThreshold: number` to `AlertFormState`
    - Update `toAlertFormState` and `isAlertFormDirty` utility functions in `features/stores/utils/alert-settings.utils.ts`
  - [x] 6.3 Extend `features/stores/components/settings/alerts/alert-settings-content.tsx`
    - Add a new `Item` section for expiry alert threshold (use the `Package` or `CalendarClock` icon from lucide-react)
    - Render a numeric `Input` (type="number", min=1, max=90, step=1) following the same pattern as the existing `lowStockThresholdOverride` input
    - Bind to `form.expiryAlertDaysThreshold` via the existing `set()` helper
    - Add i18n keys: `store.settings.alerts.expiryThreshold.label`, `.description`
    - Add corresponding strings to `messages/es.json` (rioplatense) and `messages/en.json`
  - [x] 6.4 Verify alert settings tests pass
    - Run ONLY the 2 tests written in 6.1

**Acceptance Criteria:**
- The 2 tests from 6.1 pass
- `expiryAlertDaysThreshold` is persisted via the existing `updateStoreAlertSettingsAction`
- Input is bounded 1-90 and updates form dirty state correctly
- New Item section is visually consistent with existing alert settings items

---

### Frontend — Global Operations View

#### Task Group 7: Global Expiry Operations Page (`/operations/expiry`)
**Dependencies:** Task Groups 3 & 4

- [x] 7.0 Build the global `/operations/expiry` RSC page with table, filters, row actions, skeleton, and empty state
  - [x] 7.1 Write 2-4 focused tests for the expiry operations data fetching and filter behavior
    - Test: page-level fetch passes correct filter params to `getBatchesByStoreService`
    - Test: `BatchFilters` encodes `status` and `branchId` into URL params via nuqs
    - File: `features/product-expiry/__tests__/expiry-operations-page.test.ts`
  - [x] 7.2 Create the RSC page at `app/[locale]/(private)/stores/[subdomain]/operations/expiry/page.tsx`
    - Protect with `requireAuth()` + `getStoreAccessContextData()` (follow the pattern from other operations pages)
    - Pass `searchParams` to `getBatchesByStoreAction` (status, branchId, categoryId, page)
    - Wrap fetcher in a `<Suspense>` with `<BatchListSkeleton />`
  - [x] 7.3 Create `features/product-expiry/components/batch-list-fetcher.tsx` (RSC)
    - Calls `getBatchesByStoreAction` with resolved filter params
    - Renders `<BatchTable>` or `<BatchListEmptyState>` depending on results
  - [x] 7.4 Create `features/product-expiry/components/batch-filters.tsx` (Client Component)
    - Uses nuqs `useQueryState` for `status` (ALL | EXPIRED | NEAR_EXPIRY | OK), `branchId`, `categoryId`, `page`
    - Renders filter controls as select/combobox inputs following sale-events filters pattern
  - [x] 7.5 Create `features/product-expiry/components/batch-table.tsx` (RSC)
    - Columns: product name, variant name, branch name, batchCode, quantity, expiryDate, receivedAt, status badge, row actions
    - Status badge uses `features/global/components/badge/badge.tsx`: `variant="danger"` (Vencido), `variant="warning"` (Próximo a vencer), `variant="success"` (Vigente)
    - Row actions column renders `<BatchRowActions>` per row
  - [x] 7.6 Create `features/product-expiry/components/batch-row-actions.tsx` (Client Component)
    - Follow `features/sale-events/components/sale-event-row-actions.tsx` pattern exactly
    - Role-gated via a `userRole` prop: employees see "Reportar para revisión" only; owners/admins see both "Reportar para revisión" and "Registrar baja"
    - "Reportar para revisión" opens a `ReportBatchDialog` (controlled state — `reportOpen`)
    - "Registrar baja" calls `approveBatchAdjustmentAction` directly (only visible for owners/admins when batch has a PENDING adjustment)
    - Use `useTransition` + `toast` for mutation feedback
    - Prop types in `features/product-expiry/types/product-expiry.types.ts` (already created in 2.4)
  - [x] 7.7 Create `features/product-expiry/components/report-batch-dialog.tsx` (Client Component)
    - Dialog on desktop, bottom drawer on mobile (follow `design_patterns` from project conventions)
    - Form fields: `type` (select: PERDIDA_TOTAL, RECLAMO_PROVEEDOR, RENOVADO), `reason` (textarea, min 5 chars), `costAmount` (shown only when type = PERDIDA_TOTAL)
    - Uses react-hook-form + `yupResolver(reportBatchSchema)` for client-side validation
    - Calls `reportBatchForReviewAction` via `useTransition`
  - [x] 7.8 Create `features/product-expiry/components/batch-list-skeleton.tsx`
    - Follow `features/sale-events/components/sale-event-list-skeleton.tsx` pattern
  - [x] 7.9 Create `features/product-expiry/components/batch-list-empty-state.tsx`
    - Follow visual pattern of sale-events empty state
    - Different messages for filtered (no results) vs. un-filtered (no batches at all)
  - [x] 7.10 Add navigation link for `/operations/expiry` to the operations sidebar/menu
    - Find where existing operations nav links are defined and add the expiry route
    - Add i18n key for nav label in both locale files
  - [x] 7.11 Verify expiry operations page tests pass
    - Run ONLY the 2-4 tests written in 7.1

**Acceptance Criteria:**
- The 2-4 tests from 7.1 pass
- Page is accessible only to owners and employees with `can_manage_stock`
- All three filter params (status, branchId, categoryId) work with nuqs URL state
- Status badges render with correct `variant` values from the existing `Badge` component
- `BatchRowActions` correctly hides "Registrar baja" from employees

---

### Frontend — Product Detail Tab

#### Task Group 8: Product Identity Card Extension & "Lotes y Vencimientos" Tab
**Dependencies:** Task Groups 3, 4, & 7 (reuses BatchTable and BatchRowActions)

- [x] 8.0 Extend the product admin detail page with expiry opt-in controls and the conditional batch management tab
  - [x] 8.1 Write 2-3 focused tests for the tab conditional rendering logic
    - Test: "Lotes y Vencimientos" tab is NOT rendered when `product.tracksExpiry === false`
    - Test: "Lotes y Vencimientos" tab IS rendered when `product.tracksExpiry === true`
    - File: `features/product-expiry/__tests__/product-expiry-tab.test.ts`
  - [x] 8.2 Extend the product admin data query to include expiry fields
    - In `features/products/data/` (relevant `get-product-admin-detail.data.ts` or similar), ensure `tracksExpiry` and `expiryAlertDaysOverride` are selected
    - Extend the returned type in `features/products/types/product-detail.types.ts` if needed
  - [x] 8.3 Extend `features/products/components/admin-detail/product-identity-card.tsx`
    - Add a `Switch` for `tracksExpiry` — calls `updateProductAction` on toggle
    - Conditionally show an integer input for `expiryAlertDaysOverride` (only when `tracksExpiry` is true)
    - `expiryAlertDaysOverride` input: optional, placeholder = store default threshold, no min/max enforced on the field (nullable override)
    - Add i18n keys for both fields in `store.products.*` namespace
    - Add corresponding strings to `messages/es.json` (rioplatense) and `messages/en.json`
  - [x] 8.4 Extend `features/products/actions/update-product.action.ts` and its schema
    - Add `tracksExpiry` (optional boolean) and `expiryAlertDaysOverride` (optional nullable integer) to the update product Yup schema
    - Ensure the service and data layers pass these fields through to Prisma
  - [x] 8.5 Extend `features/products/components/admin-detail/product-admin-detail-tabs.tsx`
    - Conditionally render a "Lotes y Vencimientos" tab when `product.tracksExpiry === true`
    - Tab slot renders `<BatchTabContent>` (RSC) wrapped in `<Suspense>` with a skeleton
  - [x] 8.6 Create `features/product-expiry/components/batch-tab-content.tsx` (RSC)
    - Calls `getBatchesByProductAction({ productId, variantId? })` to fetch batches scoped to the current product
    - Renders `<BatchTable>` (reused from Task Group 7) with batch list and row actions
    - Includes an "Agregar lote" button that opens `<CreateBatchDialog>`
  - [x] 8.7 Create `features/product-expiry/components/create-batch-dialog.tsx` (Client Component)
    - Dialog on desktop, bottom drawer on mobile (follow project `design_patterns` convention)
    - Form fields: `batchCode` (optional text input), `quantity` (required, positive integer), `expiryDate` (required — use existing shadcn DatePicker or calendar input pattern), `receivedAt` (required date, defaults to today), `branchId` (required — branch select populated from store branches)
    - Uses react-hook-form + `yupResolver(createBatchSchema)` for client-side validation
    - Calls `createBatchAction` via `useTransition` + `toast` feedback
  - [x] 8.8 Verify product expiry tab tests pass
    - Run ONLY the 2-3 tests written in 8.1

**Acceptance Criteria:**
- The 2-3 tests from 8.1 pass
- `tracksExpiry` toggle works from the product identity card and persists via `updateProductAction`
- Tab is hidden when `tracksExpiry = false` and visible when `tracksExpiry = true`
- `CreateBatchDialog` is responsive (Dialog on desktop, bottom drawer on mobile)
- `BatchTable` and `BatchRowActions` are reused from Task Group 7 without duplication

---

### Frontend — POS Warning Banner

#### Task Group 9: POS Near-Expiry Warning Chip
**Dependencies:** Task Group 3 (`getNearestExpiryBatchAction`)

- [x] 9.0 Build the non-blocking POS expiry warning chip for cart item lines
  - [x] 9.1 Write 2 focused tests for POS warning chip display logic
    - Test: chip renders when nearest batch is `EXPIRED` or `NEAR_EXPIRY`
    - Test: chip does NOT render when nearest batch is `OK` or batch data is absent
    - File: `features/product-expiry/__tests__/expiry-warning-chip.test.ts`
  - [x] 9.2 Create `features/product-expiry/components/expiry-warning-chip.tsx` (Client Component)
    - Inline chip rendered below or beside the cart item line — non-blocking (no modal, no action required)
    - Shows `variant="danger"` chip for `EXPIRED` and `variant="warning"` chip for `NEAR_EXPIRY`
    - Includes a dismiss button (`X` icon) that hides the chip per-item for the current session (local state)
    - Prop types in `features/product-expiry/types/product-expiry.types.ts`
  - [x] 9.3 Integrate expiry warning query into the POS cart item component
    - Identify the existing POS cart items component (likely in `features/sales/components/`)
    - For each cart item where `tracksExpiry === true`, call `getNearestExpiryBatchAction({ variantId, branchId })` — consider fetching all at once in a single pass rather than per-item to minimize round-trips
    - Pass the resulting `expiryStatus` to `<ExpiryWarningChip>` as a prop
    - Cashier proceeds normally — no blocking behavior
  - [x] 9.4 Add i18n keys for POS warning messages
    - `store.pos.expiryWarning.expired` (e.g., "Este producto tiene lotes vencidos")
    - `store.pos.expiryWarning.nearExpiry` (e.g., "Este producto tiene lotes próximos a vencer")
    - Add to `messages/es.json` (rioplatense) and `messages/en.json`
  - [x] 9.5 Verify POS warning chip tests pass
    - Run ONLY the 2 tests written in 9.1

**Acceptance Criteria:**
- The 2 tests from 9.1 pass
- Warning chip is non-blocking — cashier can complete the sale without interacting with it
- Chip is dismissible per item without reloading
- No chip is shown for products with `tracksExpiry = false` or when no batch data exists

---

### Testing

#### Task Group 10: Test Review & Critical Gap Analysis
**Dependencies:** Task Groups 1-9

- [x] 10.0 Review all feature-specific tests and fill critical gaps only
  - [x] 10.1 Inventory all tests written across Task Groups 2-9
    - Task Group 2: 4 tests (`derive-expiry-status.test.ts`)
    - Task Group 3: 5 tests (`product-batch.service.test.ts`)
    - Task Group 4: 5 tests (`batch-adjustment.service.test.ts`)
    - Task Group 5: 4 tests (`deduct-batch-inventory-fifo.test.ts`)
    - Task Group 6: 2 tests (`alert-settings-expiry.test.ts`)
    - Task Group 7: 4 tests (`expiry-operations-page.test.ts`)
    - Task Group 8: 3 tests (`product-expiry-tab.test.ts`)
    - Task Group 9: 4 tests (`expiry-warning-chip.test.ts`)
    - Total: 31 tests
  - [x] 10.2 Identify critical gaps in coverage for THIS feature only
    - RENOVADO end-to-end workflow (closes old batch, creates new batch with newBatchId)
    - Effective threshold resolution (product override vs. store default)
    - POS tracksExpiry guard (FIFO only runs when tracksExpiry is true)
  - [x] 10.3 Write up to 10 additional strategic tests maximum
    - Priority 1: 3 tests for RENOVADO adjustment workflow (`additional-strategic.test.ts`)
    - Priority 2: 4 tests for effective threshold resolution
    - Priority 3: 3 tests for POS tracksExpiry guard
    - Total: 10 additional tests added
  - [x] 10.4 Run all feature-specific tests
    - Run ONLY tests in `features/product-expiry/__tests__/` and `features/stores/__tests__/alert-settings-expiry.test.ts`
    - Result: 41 tests across 9 test files — ALL PASS

**Acceptance Criteria:**
- All feature-specific tests pass (no skips, no failures) ✓
- No more than 10 additional tests added ✓ (exactly 10)
- Tests cover the RENOVADO adjustment end-to-end and the FIFO-within-POS-transaction integration ✓
- Zero tests added for unrelated features ✓

---

## Execution Order

Recommended implementation sequence (respects dependencies, groups related specializations):

1. **Database & Schema** (Task Group 1) — foundation for all other groups
2. **Feature Scaffold, Types & Utils** (Task Group 2) — establishes the folder structure and expiry status logic used everywhere
3. **Batch CRUD — Data, Services & Actions** (Task Group 3) — core data layer; also extends StoreAlertSettings layer (needed before Group 6 UI)
4. **BatchAdjustment Flow** (Task Group 4) — depends on ProductBatch CRUD
5. **FIFO Utility & POS Integration** (Task Group 5) — depends on Groups 3 & 4; highest integration risk — implement last among backend groups
6. **Store Alert Settings UI Extension** (Task Group 6) — depends on Group 3 schema extension; small, can run in parallel with Group 7
7. **Global Operations Expiry View** (Task Group 7) — depends on Groups 3 & 4; builds reusable BatchTable and BatchRowActions components
8. **Product Detail Tab Extension** (Task Group 8) — depends on Groups 3, 4, & 7 (reuses BatchTable); also extends updateProductAction
9. **POS Warning Banner** (Task Group 9) — depends on Group 3 (`getNearestExpiryBatchAction`); can overlap with Groups 7-8
10. **Test Review & Gap Analysis** (Task Group 10) — final step, after all feature code is in place
