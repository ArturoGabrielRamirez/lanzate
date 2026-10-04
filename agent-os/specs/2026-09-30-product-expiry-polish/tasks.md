# Task Breakdown: Product Expiry Polish

## Overview
Total Task Groups: 5
Total Tasks: ~22

## Task List

### Types & Data Layer

#### Task Group 1: Types and Data Functions
**Dependencies:** None

- [x] 1.0 Complete types and data layer
  - [x] 1.1 Write 2-4 focused tests for the two new data functions
    - Test that `getProductsWithExpiryTrackingData` returns only products where `tracksExpiry: true` for the given `storeId`
    - Test that `getProductsWithoutExpiryTrackingData` returns only products where `tracksExpiry: false`, with only `id` and `name` fields
    - Keep mocks minimal — mock Prisma client only; do not spin up a real database
    - Place tests in `__tests__/features/product-expiry/data/`
  - [x] 1.2 Add new types to `features/product-expiry/types/product-expiry.types.ts`
    - `TrackedProductRow`: product `id`, `name`, active batch count, worst-case `ExpiryStatus`, and an array of per-batch sub-rows (batch code, quantity, expiry date, branch name, `ExpiryStatus`)
    - `UntrackedProductRow`: `{ id: string; name: string }` only
    - `ExpiryTrackedSectionProps`: `{ products: TrackedProductRow[]; storeId: string; subdomain: string }`
    - `ExpiryUntrackedPanelProps`: `{ products: UntrackedProductRow[] }`
    - Use `Prisma.ProductBatchGetPayload` or existing enriched types as the foundation rather than duplicating fields manually
  - [x] 1.3 Create `features/product-expiry/data/get-products-with-expiry-tracking.data.ts`
    - Export `getProductsWithExpiryTrackingData(storeId: string): Promise<TrackedProductRow[]>`
    - Prisma query: `Product.findMany` where `{ storeId, tracksExpiry: true }`, include `productBatches` filtered to `quantity > 0`, include `branch` select on each batch
    - Compute `ExpiryStatus` per batch using the existing status-derivation logic already present in the feature (check `utils/` or `services/` for the helper)
    - Aggregate worst-case status per product: EXPIRED > NEAR_EXPIRY > OK
    - Use `@/` aliases; no relative imports
  - [x] 1.4 Create `features/product-expiry/data/get-products-without-expiry-tracking.data.ts`
    - Export `getProductsWithoutExpiryTrackingData(storeId: string): Promise<UntrackedProductRow[]>`
    - Prisma query: `Product.findMany` where `{ storeId, tracksExpiry: false }`, select `{ id: true, name: true }` only
    - Use `@/` aliases; no relative imports
  - [x] 1.5 Export both new data functions from `features/product-expiry/data/index.ts`
  - [x] 1.6 Run only the tests written in 1.1
    - Command: `bun test __tests__/features/product-expiry/data/`
    - Verify both data function tests pass; do NOT run the full suite

**Acceptance Criteria:**
- The 2-4 tests from 1.1 pass
- `TrackedProductRow`, `UntrackedProductRow`, `ExpiryTrackedSectionProps`, and `ExpiryUntrackedPanelProps` are exported from the types file
- Both data functions are callable and typed correctly
- No relative imports anywhere in the new files

---

### UI Components

#### Task Group 2: Tracked Section and Untracked Panel Components
**Dependencies:** Task Group 1

- [x] 2.0 Complete UI components
  - [x] 2.1 Write 2-4 focused tests for the two new components
    - Test that `ExpiryTrackedSection` renders an empty state message when passed an empty `products` array
    - Test that `ExpiryUntrackedPanel` renders a static "all products tracked" message when passed an empty array
    - Place tests in `__tests__/features/product-expiry/components/`
    - Mock `CreateBatchDialog` to avoid rendering the full dialog tree
  - [x] 2.2 Create `features/product-expiry/components/expiry-tracked-section.tsx`
    - Add `"use client"` directive — the component uses `useState` for expand/collapse and dialog state
    - Import props type from `@/features/product-expiry/types/product-expiry.types`
    - Render a row per `TrackedProductRow`: product name, active batch count, worst-case status badge, and a small secondary [+ Lote] button
    - Status badge: check whether `ExpiryWarningChip` supports suppressing the dismiss button (e.g., a no-op `onDismiss` prop or a boolean flag). If it does not, render a plain styled badge using the same `ExpiryStatus` value and the same color tokens used by `ExpiryWarningChip` — do not add an X affordance
    - Each row is expandable (via local `expandedId` state) to reveal per-batch sub-rows: batch code, quantity, expiry date, branch name, `ExpiryWarningChip`
    - Manage `selectedProductId: string | null` and `dialogOpen: boolean` in local state
    - Render one `CreateBatchDialog` instance at the bottom of the component wired to `selectedProductId` and `dialogOpen`/`setDialogOpen`
    - Empty state when `products.length === 0`: render a descriptive message, no table chrome
    - Use Tailwind CSS v4 classes for layout; no inline styles
  - [x] 2.3 Create `features/product-expiry/components/expiry-untracked-panel.tsx`
    - Add `"use client"` directive — uses `useState` for the Radix `Collapsible` open flag
    - Import props type from `@/features/product-expiry/types/product-expiry.types`
    - Import `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` from `@/features/shadcn/components/ui/collapsible` (same path as `basic-info-step.tsx`)
    - Header: "Sin seguimiento (N)" where N is `products.length`
    - Rotate chevron icon on open/close using a CSS class toggled by the open state flag
    - If `products.length === 0`: render a static "todos los productos tienen seguimiento" message with no collapse toggle
    - Panel body: flat list of product names — no actions, no links
  - [x] 2.4 Export both new components from `features/product-expiry/components/index.ts`
  - [x] 2.5 Run only the tests written in 2.1
    - Command: `bun test __tests__/features/product-expiry/components/`
    - Verify both component tests pass; do NOT run the full suite

**Acceptance Criteria:**
- The 2-4 tests from 2.1 pass
- `ExpiryTrackedSection` renders correctly with and without products; [+ Lote] button wires to `CreateBatchDialog`
- `ExpiryUntrackedPanel` collapses by default and handles the zero-product edge case
- No props interfaces defined inside component files — all props imported from `types/`
- No relative imports

---

### New Page

#### Task Group 3: Operations/Expiry Page and Route Redirect
**Dependencies:** Task Groups 1 and 2

- [x] 3.0 Complete new page and route redirect
  - [x] 3.1 Create `app/[locale]/(private)/stores/[subdomain]/operations/expiry/page.tsx`
    - This is a Server Component (no `"use client"`)
    - Define `OperationsExpiryPageProps` with `params: Promise<{ locale: string; subdomain: string }>` to match App Router async params convention
    - Port the auth + access guard block verbatim from the existing `products/expiry/page.tsx`: `requireAuth`, `getStoreAccessContextData`, `canAccess` check (owner or `can_manage_stock`)
    - Call `getProductsWithExpiryTrackingData(storeId)` and `getProductsWithoutExpiryTrackingData(storeId)` (both already typed)
    - Wrap content in `ContainerInner` with `className="grow flex flex-col gap-4"`
    - Render heading "Con seguimiento" above `ExpiryTrackedSection`
    - Render `ExpiryUntrackedPanel` below
    - All imports use `@/` aliases
  - [x] 3.2 Replace body of `app/[locale]/(private)/stores/[subdomain]/products/expiry/page.tsx` with a redirect
    - Update params destructuring to extract both `locale` and `subdomain` (the redirect URL needs both)
    - Replace page body with `redirect(`/${locale}/stores/${subdomain}/operations/expiry`)` using `redirect` from `next/navigation`
    - Keep the file; do not delete it — the redirect must remain in place for existing bookmarks and links

**Acceptance Criteria:**
- Visiting `/stores/[subdomain]/operations/expiry` renders the new two-section layout with auth guard intact
- Visiting the old `/stores/[subdomain]/products/expiry` URL immediately redirects to `/operations/expiry`
- TypeScript strict mode passes on both files (`bun typecheck` or IDE check)

---

### Navigation & Link Updates

#### Task Group 4: Href and Sidebar Wiring Updates
**Dependencies:** Task Group 3 (destination route must exist)

- [x] 4.0 Complete all navigation and link updates
  - [x] 4.1 Update `features/stores/components/admin-panel-section.tsx`
    - Change the expiry `AdminCard` `href` prop value from `` `/stores/${subdomain}/products/expiry` `` to `` `/stores/${subdomain}/operations/expiry` ``
    - No other changes — icon, `iconVariant` logic, title, and subtitle are correct as-is
  - [x] 4.2 Update `features/stores/components/store-admin-sidebar.constants.tsx` (two changes in one file)
    - Change the expiry entry's href from `/products/expiry` to `/operations/expiry`
    - Move the expiry sidebar entry from the `case 'products':` block to the `case 'operations':` block so the sidebar item highlights when the user is under `/operations/expiry`
  - [x] 4.3 Update `features/stores/components/store-keyboard-shortcuts-provider.tsx` (two changes in one file)
    - Change the `E` shortcut's navigation target href from `/products/expiry` to `/operations/expiry`
    - Expand the `E` shortcut's segment guard from `segment === 'products'` to `segment === 'products' || segment === 'operations'` so the shortcut continues to fire from the operations section
  - [x] 4.4 Update `features/sale-events/components/sale-events-table.tsx`
    - Locate the Link inside the tooltip at approximately line 75
    - Change the href from the `/products/expiry` path to `/operations/expiry`
    - No other changes to the tooltip or Link component

**Acceptance Criteria:**
- The expiry AdminCard on the operations home navigates to `/operations/expiry`
- The sidebar item for Expiry is active/highlighted when the user is at `/operations/expiry`
- The `E` keyboard shortcut navigates to `/operations/expiry` from both the products and operations sections
- The sale-events tooltip link points to `/operations/expiry`
- No remaining references to `/products/expiry` as a navigation destination (old page file itself can keep its redirect call)

---

### Testing

#### Task Group 5: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–4

- [x] 5.0 Review existing tests and fill critical gaps only
  - [x] 5.1 Review the tests written in Task Groups 1 and 2
    - Review the 2-4 data function tests from Task 1.1
    - Review the 2-4 component tests from Task 2.1
    - Total existing feature tests: approximately 4-8
  - [x] 5.2 Analyze gaps for this feature only
    - Identify whether the redirect from `/products/expiry` to `/operations/expiry` is covered
    - Identify whether the end-to-end flow (page renders with data → [+ Lote] button → dialog opens) is exercised
    - Focus only on gaps introduced by this spec — do NOT assess unrelated expiry feature coverage
  - [x] 5.3 Write up to 10 additional strategic tests if gaps are critical
    - Add a test verifying the `products/expiry` page calls `redirect()` with the correct target URL
    - Add a test verifying `ExpiryTrackedSection` opens `CreateBatchDialog` with the correct `productId` when [+ Lote] is clicked
    - Stop here unless a critical workflow remains uncovered — do NOT write exhaustive coverage
  - [x] 5.4 Run all feature-specific tests
    - Command: `bun test __tests__/features/product-expiry/`
    - Expected total: approximately 8-18 tests
    - Verify all pass; do NOT run the full application suite at this stage

**Acceptance Criteria:**
- All feature-specific tests pass
- The redirect behavior and the [+ Lote] → dialog flow are covered
- No more than 10 tests added in this group
- Testing is scoped exclusively to files changed or added by this spec

---

## Execution Order

1. Types & Data Layer (Task Group 1) — establishes types and data before anything else consumes them
2. UI Components (Task Group 2) — builds components against the finalized types
3. New Page & Route Redirect (Task Group 3) — assembles the page from the components and data, then replaces the old page
4. Navigation & Link Updates (Task Group 4) — wires all four navigation entry-points to the new route
5. Test Review & Gap Analysis (Task Group 5) — validates the complete feature end-to-end
