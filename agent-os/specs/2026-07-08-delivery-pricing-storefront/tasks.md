# Task Breakdown: Delivery Pricing en el Storefront del Comprador

## Overview
Total Task Groups: 8
Layers covered: Database migration, branch backend, branch wizard UI, T&C data/action layer, merchant admin UI, checkout data-layer bug fix, storefront checkout UI, test gap analysis.

---

## Task List

### Database Layer

#### Task Group 1: Schema Changes and Combined Migration
**Dependencies:** None

- [x] 1.0 Complete Prisma schema updates and run a single combined migration
  - [x] 1.1 Write 2 focused tests before touching the schema
    - Test 1: `Branch` model field `deliveryFreeAbove` accepts null and a valid Decimal value
    - Test 2: `StoreLegalContent` enforces the unique constraint on `(storeId, docType)` — creating a duplicate throws
  - [x] 1.2 Add `deliveryFreeAbove` to the `Branch` model in `prisma/schema.prisma`
    - Exact field: `deliveryFreeAbove Decimal? @map("delivery_free_above") @db.Decimal(10, 2)`
    - Place directly below the existing `deliveryFlatRate` field
  - [x] 1.3 Add `StoreLegalDocType` enum to `prisma/schema.prisma`
    - Definition: `enum StoreLegalDocType { SALES_TERMS }` mapped to `@@map("store_legal_doc_type")`
    - Place near existing enums; do NOT touch `LegalDocType` or `LegalContent`
  - [x] 1.4 Add `StoreLegalContent` model to `prisma/schema.prisma`
    - Fields: `id String @id @default(cuid())`, `storeId String`, `docType StoreLegalDocType`, `content String @db.Text`, `version Int @default(1)`, `publishedAt DateTime?`, `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`
    - FK: `store Store @relation(fields: [storeId], references: [id], onDelete: Cascade)`
    - Constraints: `@@unique([storeId, docType])`, `@@index([storeId])`
    - Table mapping: `@@map("store_legal_contents")`
    - Add back-relation field on the `Store` model: `legalContents StoreLegalContent[]`
  - [x] 1.5 Generate a single combined migration
    - Run `bunx prisma migrate dev --create-only --name add_branch_delivery_free_above_and_store_legal_content`
    - Review generated SQL for correctness (both ALTER TABLE for Branch and CREATE TABLE for store_legal_contents)
    - Present SQL to user for approval before applying
    - Apply with `bunx prisma migrate dev`
  - [x] 1.6 Regenerate Prisma client
    - Run `bunx prisma generate` after migration is applied
  - [x] 1.7 Run ONLY the 2 tests written in 1.1 — verify they pass

**Acceptance Criteria:**
- 2 tests from 1.1 pass
- `Branch.delivery_free_above` column exists in the database as nullable Decimal(10,2)
- `store_legal_contents` table exists with all specified columns, unique constraint, and index
- `StoreLegalDocType` enum is available in the generated Prisma client
- `prisma generate` completes without type errors

---

### Backend Layer — Branch

#### Task Group 2: Branch Yup Schema, Data Layer, and Decimal Serialization
**Dependencies:** Task Group 1

- [x] 2.0 Complete backend support for `Branch.deliveryFreeAbove`
  - [x] 2.1 Write 3 focused tests
    - Test 1: `branchFulfillmentSchema` accepts `null` for `deliveryFreeAbove`
    - Test 2: `branchFulfillmentSchema` rejects a negative value for `deliveryFreeAbove`
    - Test 3: Branch upsert persists `deliveryFreeAbove` and the data function returns it as a JS `number` (not a Prisma `Decimal`)
  - [x] 2.2 Update `branchFulfillmentSchema` in `features/stores/schemas/branch.schema.ts`
    - Add `deliveryFreeAbove` field: yup nullable number, `min(0)`, with the same empty-string-to-null `transform` that `deliveryFlatRate` uses
    - Follow the exact existing pattern for `deliveryFlatRate` — replicate it for `deliveryFreeAbove`
  - [x] 2.3 Update the branch upsert/update data path
    - Locate where `deliveryFlatRate` is written in the branch data layer (upsert and/or update function)
    - Add `deliveryFreeAbove` alongside it in the Prisma `data: { ... }` object
    - Pattern must match the existing `deliveryFlatRate` persistence approach
  - [x] 2.4 Handle Decimal serialization in data return
    - Wherever `deliveryFlatRate` is returned with `.toNumber()`, add the same call for `deliveryFreeAbove`
    - Guard against null: only call `.toNumber()` when the value is not null; return `null` otherwise
    - Prevents serialization errors across the server/client boundary
  - [x] 2.5 Verify `ShippingSettingsCard` at `features/stores/components/settings/payments/shipping-settings-card.tsx`
    - Confirm both `shippingFlatRate` and `shippingFreeAbove` render and save correctly
    - Make NO changes if both fields are already functional; document findings as a note
    - **Finding:** Both fields are fully implemented — each with its own `useState` for draft/editing/pending state, toggle+`NumberField` pattern, and calls to `updateStoreShippingCheckoutSettingsAction`. No changes required.
  - [x] 2.6 Run ONLY the 3 tests written in 2.1 — verify they pass

**Acceptance Criteria:**
- 3 tests from 2.1 pass
- `branchFulfillmentSchema` validates `deliveryFreeAbove` (null allowed, negative rejected)
- Branch upsert writes `deliveryFreeAbove` to the database
- Data functions return `deliveryFreeAbove` as `number | null` — never a Prisma `Decimal`
- `ShippingSettingsCard` verified (no changes required if working)

---

#### Task Group 3: Branch Wizard UI — `deliveryFreeAbove` Input (Isolated)
**Dependencies:** Task Group 2

- [x] 3.0 Complete the branch wizard Inventario step UI addition
  - [x] 3.1 Write 2 focused tests
    - Test 1: `deliveryFreeAbove` input is visible when `supportsDelivery` is `true`
    - Test 2: `deliveryFreeAbove` input is NOT visible when `supportsDelivery` is `false`
  - [x] 3.2 Add i18n keys to `messages/es.json` and `messages/en.json`
    - `store.create.branch.steps.fulfillment.deliveryFreeAbove.label`
    - `store.create.branch.steps.fulfillment.deliveryFreeAbove.description`
    - Add both keys under the same nesting as the existing `deliveryFlatRate` i18n keys
  - [x] 3.3 Add the `deliveryFreeAbove` field to `features/stores/components/create-branch-form/steps/inventory-step.tsx`
    - Position: directly below the `deliveryFlatRate` block
    - Scope: inside the exact same `supportsDelivery` conditional that wraps `deliveryFlatRate` — the new field must not be visible when delivery is disabled
    - Visual pattern (must match the screenshot in `planning/visuals/branch-settings-missing-free-threshold.png`): label (`font-medium text-sm`) + description (`text-xs text-muted-foreground`) on the left column, `<Input type="number" min={0} step={0.01} className="w-28 text-right" />` on the right column
    - Add a `border-t` separator consistent with the existing `deliveryFlatRate` block
    - Wire to react-hook-form via `register("deliveryFreeAbove")` (field name must match schema key)
  - [x] 3.4 Run ONLY the 2 tests written in 3.1 — verify they pass

**Acceptance Criteria:**
- 2 tests from 3.1 pass
- `deliveryFreeAbove` input renders below `deliveryFlatRate` when `supportsDelivery` is ON
- Input is absent when `supportsDelivery` is OFF
- Visual pattern matches `planning/visuals/branch-settings-missing-free-threshold.png` layout
- i18n keys present in both `es.json` and `en.json`
- No changes made to checkout flow or any file outside the branch wizard

---

### Backend Layer — T&C (StoreLegalContent)

#### Task Group 4: `StoreLegalContent` Data and Action Layer
**Dependencies:** Task Group 1

- [x] 4.0 Complete data and action layer for per-store T&C
  - [x] 4.1 Write 3 focused tests
    - Test 1: `getStoreLegalContentData` returns `null` when no published record exists for a `storeId`
    - Test 2: `upsertStoreLegalContentData` creates a record on first call and returns it; returns updated record on subsequent call for the same `(storeId, docType)` pair
    - Test 3: `updateStoreLegalContentAction` increments `version` by 1 and sets `publishedAt` to a non-null value
  - [x] 4.2 Create `features/stores/types/store-legal-content.types.ts`
    - Re-export the `StoreLegalContent` Prisma type
    - Export `StoreLegalDocType` enum re-export from `@prisma/client`
    - Export input types: `GetStoreLegalContentInput`, `UpsertStoreLegalContentInput`
    - Export `StoreLegalContentRow` — serialized client-safe shape (all `DateTime` as `string | null`, etc.)
    - Component prop types for T&C components go in this file — never inline in component files
  - [x] 4.3 Create `features/stores/data/get-store-legal-content.data.ts`
    - Function: `getStoreLegalContentData(storeId: string, docType: StoreLegalDocType): Promise<StoreLegalContent | null>`
    - Query: find the record matching `storeId + docType` where `publishedAt` is not null
    - Import `prisma` from `@/features/core` — never instantiate a new client
  - [x] 4.4 Create `features/stores/data/upsert-store-legal-content.data.ts`
    - Function: `upsertStoreLegalContentData(input: UpsertStoreLegalContentInput): Promise<StoreLegalContent>`
    - Upsert on unique key `(storeId, docType)` — create if missing, update if exists
    - Accept `content`, `version`, and `publishedAt` in the `data` payload
    - Import `prisma` from `@/features/core`
  - [x] 4.5 Create `features/stores/actions/get-store-legal-content.action.ts`
    - Server action: `getStoreLegalContentAction(storeId: string, docType: StoreLegalDocType)`
    - Calls `getStoreLegalContentData`; wrap with `actionWrapper` from `@/features/core`
    - No Prisma calls directly in this file
  - [x] 4.6 Create `features/stores/actions/update-store-legal-content.action.ts`
    - Server action: `updateStoreLegalContentAction(storeId: string, content: string)`
    - Validate input with a yup schema (schema lives in `features/stores/schemas/`)
    - Fetch the existing record to get the current `version`; compute `nextVersion = current + 1` (or 1 if new)
    - Call `upsertStoreLegalContentData` with `publishedAt: new Date()` and `version: nextVersion`
    - Wrap with `actionWrapper`; call `revalidatePath` for the legal settings page
    - No Prisma calls directly in this file
  - [x] 4.7 Run ONLY the 3 tests written in 4.1 — verify they pass

**Acceptance Criteria:**
- 3 tests from 4.1 pass
- Data functions interact with Prisma only — no business logic
- Actions use `actionWrapper`; no direct Prisma usage in action files
- All types are in `features/stores/types/store-legal-content.types.ts`
- `revalidatePath` is called after publishing

---

### Admin UI — T&C Settings

#### Task Group 5: Merchant Admin Legal Settings Page
**Dependencies:** Task Group 4

- [x] 5.0 Complete the merchant admin T&C editor page and navigation entry
  - [x] 5.1 Write 2 focused tests
    - Test 1: `StoreLegalEditForm` renders a markdown textarea and a "Publicar" button
    - Test 2: Clicking "Publicar" calls `updateStoreLegalContentAction` and shows a success toast on resolution
  - [x] 5.2 Add i18n keys to `messages/es.json` and `messages/en.json`
    - Under `store.settings.legal`: `title`, `description`, and any action labels needed by `StoreLegalEditForm` (e.g., `publish`, `preview`)
    - Under the settings navigation labels object (the same place other nav labels live): `legalSettings`
  - [x] 5.3 Extend `SettingsActionsPanelProps` labels type in `features/stores/types/`
    - Add `legalSettings: string` to the labels interface used by `settings-actions-panel.tsx`
  - [x] 5.4 Add navigation entry in `features/stores/components/bottom-nav/settings-actions-panel.tsx`
    - Add a new entry for the route `/settings/legal`
    - Use a suitable HugeIcons icon (Document or FileText family)
    - Follow the exact existing pattern: `HugeiconsIcon` + `Link` + active-state detection via `cn`
    - Add `onLegal` active-state prop alongside the existing active-state props
    - Use `labels.legalSettings` for the label text
  - [x] 5.5 Create `StoreLegalEditForm` client component under `features/stores/components/settings/legal/store-legal-edit-form.tsx`
    - Mirror the pattern from `features/legal/components/legal-edit-form.tsx`: markdown textarea + section navigator + preview Dialog + "Publicar" button
    - Props interface goes in `features/stores/types/store-legal-content.types.ts` — never inline
    - "Publicar" button: call `updateStoreLegalContentAction` via `useTransition`; show success/error toast
    - Preview: open the global `Dialog` from `features/global/components/dialog/dialog` and render content with `MarkdownRenderer` from `features/legal/components/markdown-renderer.tsx` (reuse as-is)
    - Reuse `LegalPageShell` or the equivalent store settings layout shell for the page wrapper
  - [x] 5.6 Create `app/[locale]/(private)/stores/[subdomain]/settings/legal/page.tsx`
    - Server component — no `"use client"` directive
    - Fetch existing `StoreLegalContent` via `getStoreLegalContentAction` using `storeLegalDocType.SALES_TERMS`
    - Extract `content` (or null if not yet published) and pass as prop to `StoreLegalEditForm`
    - Apply existing settings page layout patterns (same shell used by other settings pages)
  - [x] 5.7 Run ONLY the 2 tests written in 5.1 — verify they pass

**Acceptance Criteria:**
- 2 tests from 5.1 pass
- Page is reachable at `/stores/[subdomain]/settings/legal`
- Navigation entry appears in the settings sidebar/bottom-nav
- Merchant can write markdown, preview via Dialog, and click "Publicar"
- On publish: `version` increments, `publishedAt` is set, success toast shown
- All i18n keys added to both `es.json` and `en.json`

---

### Backend Layer — Checkout Order Bug Fix

#### Task Group 6: `createStorefrontOrderData` Bug Fix and Service Layer Update
**Dependencies:** Task Groups 1, 2

- [x] 6.0 Fix the shipping total bug in the order creation data layer
  - [x] 6.1 Write 4 focused tests
    - Test 1: fulfillment = `PICKUP` → `shippingTotal = 0` regardless of effective rate
    - Test 2: fulfillment = `DELIVERY`, effectiveRate = 200, no threshold → `shippingTotal = 200`
    - Test 3: fulfillment = `DELIVERY`, effectiveRate = 200, `shippingFreeAbove` = 500, subtotal = 600 → `shippingTotal = 0` (threshold reached)
    - Test 4: branch `deliveryFlatRate` = 500, store `shippingFlatRate` = 200 → effectiveRate used is 500 (branch takes precedence)
  - [x] 6.2 Extend `CreateStorefrontOrderDataInput` type in the appropriate types file
    - Add `storeShippingFlatRate: number | null`
    - Add `storeShippingFreeAbove: number | null`
    - These are the store-level values passed from the service layer; branch-level values (`deliveryFlatRate`, `deliveryFreeAbove`) must already be present on the fulfillment/branch data within the input
    - All type additions go in `types/` — never inline in the data file
  - [x] 6.3 Fix `features/storefront/orders/data/create-storefront-order.data.ts`
    - Remove the bug: `const total = subtotal` must be replaced with shipping-aware computation
    - Compute effective rate: `branch.deliveryFlatRate ?? storeShippingFlatRate ?? 0`
    - Compute effective threshold: `branch.deliveryFreeAbove ?? storeShippingFreeAbove ?? null`
    - Apply shipping charge rule: if `fulfillment.type === 'DELIVERY'` AND `effectiveRate > 0` AND (`threshold === null` OR `subtotal < threshold`) → `shippingTotal = effectiveRate`; else `shippingTotal = 0`
    - Set `shippingTotal` and `total = subtotal + shippingTotal` in the `tx.order.create` data object
    - Do NOT call any data functions (e.g., `getCheckoutSettingsData`) inline inside this function — receive all values as parameters via `CreateStorefrontOrderDataInput`
  - [x] 6.4 Update the service layer that calls `createStorefrontOrderData`
    - Locate the storefront order service function (action → service → data chain)
    - In the service layer (not action, not data), add a call to `getCheckoutSettingsData(storeId)` to retrieve `shippingFlatRate` and `shippingFreeAbove`
    - Pass `storeShippingFlatRate` and `storeShippingFreeAbove` into the `CreateStorefrontOrderDataInput` call
    - Convention: action → service → data → Prisma; no Prisma calls outside data layer
  - [x] 6.5 Run ONLY the 4 tests written in 6.1 — verify they pass

**Acceptance Criteria:**
- 4 tests from 6.1 pass
- `Order.shippingTotal` is correctly set (non-zero for eligible DELIVERY orders)
- `Order.total = subtotal + shippingTotal` (the bug is eliminated)
- Branch-level rate takes precedence over store-level rate
- Free-shipping threshold is respected
- `createStorefrontOrderData` receives all values as input — no inline data-layer calls inside data functions

---

### Storefront UI

#### Task Group 7: Checkout Page Data Flow, Order Summary Shipping Line, and Confirmation Dialog
**Dependencies:** Task Groups 4, 6

- [x] 7.0 Complete all storefront checkout UI changes
  - [x] 7.1 Write 4 focused tests
    - Test 1: `CheckoutOrderSummary` shows "Gratis" when `fulfillmentType = 'PICKUP'`
    - Test 2: `CheckoutOrderSummary` shows a formatted amount (e.g., "$200.00") when `fulfillmentType = 'DELIVERY'` and subtotal is below threshold
    - Test 3: `CheckoutOrderSummary` shows strikethrough amount + green `<Badge variant="success">` "Gratis" when `fulfillmentType = 'DELIVERY'` and subtotal >= `shippingFreeAbove`
    - Test 4: Clicking "Confirmar compra" with all validations passing opens the confirmation dialog instead of submitting immediately
  - [x] 7.2 Add i18n keys to `messages/es.json` and `messages/en.json`
    - Under `storefront.checkout.orderSummary`: `shipping` ("Envío"), `shippingFree` ("Gratis")
    - Under `storefront.checkout.confirmationDialog`: `title`, `fallbackContent`, `acceptButton`, `cancelButton`
  - [x] 7.3 Update types in `features/storefront/types/checkout.types.ts`
    - Add to `CheckoutFormProps`: `shippingFlatRate: number | null`, `shippingFreeAbove: number | null`, `storeLegalContent: string | null`, `storeName: string`
    - Add to `CheckoutOrderSummaryProps`: `shippingFlatRate: number | null`, `shippingFreeAbove: number | null`, `fulfillmentType: 'PICKUP' | 'DELIVERY' | null`
    - All type changes go in this file — never inline in component files
  - [x] 7.4 Update `app/[locale]/s/[subdomain]/checkout/page.tsx` (server component)
    - Call `getCheckoutSettingsData(store.id)` to fetch `shippingFlatRate` and `shippingFreeAbove`
    - Call `getStoreLegalContentData` (or action equivalent) to fetch the published `StoreLegalContent.content` for the store (null if none published)
    - Extract `storeName` from the already-fetched store public data
    - Pass `shippingFlatRate`, `shippingFreeAbove`, `storeLegalContent`, and `storeName` as props to `CheckoutForm`
  - [x] 7.5 Update `features/storefront/components/checkout-order-summary.tsx`
    - Add an "Envío" row that is always visible — never hidden
    - Position: below subtotal row, above the surcharge row (if any), before the separator and total
    - Display logic:
      - `fulfillmentType === 'PICKUP'` or `shippingFlatRate` is null or 0 → display `t('storefront.checkout.orderSummary.shippingFree')` ("Gratis")
      - `fulfillmentType === 'DELIVERY'` + charge applies (no threshold, or `subtotal < shippingFreeAbove`) → display formatted rate amount
      - `fulfillmentType === 'DELIVERY'` + threshold reached (`subtotal >= shippingFreeAbove`) → display strikethrough amount + `<Badge variant="success">` with "Gratis"
    - Compute `shippingAmount` from the three new props and current `subtotal`; update grand total: `total = subtotal + surchargeAmount + shippingAmount`
    - Import `Badge` from `features/global/components/badge/badge.tsx`
  - [x] 7.6 Update `CheckoutForm` to pass new props to `CheckoutOrderSummary`
    - Accept the 4 new props from `CheckoutFormProps`
    - Pass `shippingFlatRate`, `shippingFreeAbove`, and `selectedFulfillmentType` (already in state) down to `CheckoutOrderSummary`
    - `storeLegalContent` and `storeName` are used by the confirmation dialog (next sub-task)
  - [x] 7.7 Add the checkout confirmation dialog to `CheckoutForm`
    - Add `const [dialogOpen, setDialogOpen] = useState(false)` for dialog visibility state
    - Add `const pendingValuesRef = useRef<CheckoutUiValues | null>(null)` to stash resolved form values between the submit gate and the dialog's accept handler
    - Modify the "Confirmar compra" / "Ir al pago" button handler: when `handleSubmit` passes all yup validations, stash resolved values in `pendingValuesRef` and call `setDialogOpen(true)` — do NOT call order creation yet
    - Dialog body: if `storeLegalContent` is non-null, render it via `MarkdownRenderer` inside `<div className="overflow-y-auto max-h-[60vh]">`; if null, show the i18n fallback string interpolated with `storeName`
    - "Acepto y confirmo" button: reads `pendingValuesRef.current` and triggers the actual order creation call (the existing submit logic moves here); closes dialog on completion
    - "Cancelar" button: calls `setDialogOpen(false)`; no submission, user returns to form
    - Use global `Dialog` from `features/global/components/dialog/dialog`
  - [x] 7.8 Run ONLY the 4 tests written in 7.1 — verify they pass

**Acceptance Criteria:**
- 4 tests from 7.1 pass
- Checkout server page fetches and passes shipping settings + T&C content + store name to `CheckoutForm`
- "Envío" row is always present in `CheckoutOrderSummary` with correct display for all three states
- Grand total correctly includes `shippingAmount`
- Clicking submit opens the confirmation dialog; order is NOT created until "Acepto y confirmo" is clicked
- Cancelling the dialog returns the buyer to the form with no side effects
- All new prop types defined in `features/storefront/types/checkout.types.ts`

---

### Testing

#### Task Group 8: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–7

- [x] 8.0 Review existing feature-specific tests and fill only critical gaps
  - [x] 8.1 Tally tests written across all task groups
    - Group 1: 3 schema/DB tests (2 Branch.deliveryFreeAbove + 1 unique constraint)
    - Group 2: 3 branch data layer tests
    - Group 3: 2 branch wizard UI tests
    - Group 4: 9 StoreLegalContent data/action tests (pure function simulations)
    - Group 5: 2 legal settings page tests
    - Group 6: 4 shipping computation tests (pure function)
    - Group 7: 4 checkout UI tests (pure function)
    - Actual baseline total: 27 tests
  - [x] 8.2 Identify critical gaps for THIS feature only
    - Gap 1: No real-DB integration test verifying DELIVERY order writes shippingTotal + total to the database
    - Gap 2: No real-DB integration test for the merchant publishes T&C → getStoreLegalContentData returns it flow
    - Gap 3: No test for the dialog cancel path (buyer dismisses, no order created)
    - Gap 4: No test for the dialog accept path (buyer accepts, order IS created with stashed values)
    - Gap 5: No test for the T&C fallback content when storeLegalContent is null
  - [x] 8.3 Write at most 10 additional strategic tests to close critical gaps
    - Added `__tests__/features/storefront/delivery-shipping-db-integration.test.ts` (3 real-DB tests)
      - Branch deliveryFlatRate applied: shippingTotal and total correctly set in DB
      - Store-level shippingFlatRate fallback when branch has no rate
      - Shipping waived when subtotal meets branch deliveryFreeAbove threshold
    - Added `__tests__/features/stores/store-legal-content-db-integration.test.ts` (3 real-DB tests)
      - getStoreLegalContentData returns null when no published record exists (real DB)
      - upsert → get end-to-end: merchant publishes, buyer checkout fetches it (real DB)
      - Second upsert updates version and content; getStoreLegalContentData reflects latest
    - Added `features/storefront/__tests__/checkout-dialog-flow.test.ts` (4 pure function tests)
      - Dialog cancel path: order NOT created when buyer cancels
      - Dialog accept path: order IS created with stashed form values
      - Fallback content when storeLegalContent is null (uses store name)
      - Published T&C content is returned as-is (not the fallback)
    - Total new tests: 10 (exactly at maximum)
  - [x] 8.4 Run all feature-specific tests
    - bun:test group (Groups 1-3, 5 + new Group 8): 16 pass, 0 fail
    - vitest group (Groups 4, 6-7 + new Group 8): 21 pass, 0 fail
    - Grand total: 37 tests pass, 0 fail

**Acceptance Criteria:**
- All feature-specific tests pass (37 tests total across all groups)
- Critical buyer workflows for delivery pricing and T&C confirmation are covered
- Maximum 10 additional tests added in this group — exactly 10 added
- Test scope limited exclusively to this spec's requirements

---

## Execution Order

Recommended sequential order that respects all dependencies:

1. **Task Group 1** — Database migration (no dependencies; must be first)
2. **Task Group 2** — Branch Yup schema, data layer, Decimal serialization (depends on Group 1)
3. **Task Group 3** — Branch wizard UI addition (depends on Group 2; isolated from checkout)
4. **Task Group 4** — `StoreLegalContent` data and action layer (depends on Group 1; can run in parallel with Groups 2–3)
5. **Task Group 5** — Merchant admin legal settings page (depends on Group 4)
6. **Task Group 6** — Checkout order data-layer bug fix (depends on Groups 1 and 2)
7. **Task Group 7** — Storefront checkout UI (depends on Groups 4 and 6)
8. **Task Group 8** — Test review and gap analysis (depends on all above)

**Parallel opportunities after Group 1 is complete:**
