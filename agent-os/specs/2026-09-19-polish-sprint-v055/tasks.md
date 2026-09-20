# Task Breakdown: Polish Sprint v0.55

## Overview

Total Task Groups: 4
Total Tasks: ~30 sub-tasks across 3 feature areas + test review

---

## Task List

### Area 1: Flyer Generator Theming

#### Task Group 1: WCAG Contrast Utility and Flyer Theming
**Dependencies:** None

- [x] 1.0 Complete flyer generator theming
  - [x] 1.1 Write 2–5 focused tests for the new utility functions
    - Test `getContrastTextColor` with a very dark hex (e.g., `#1a1a2e`) → expects `'#ffffff'`
    - Test `getContrastTextColor` with a very light hex (e.g., `#f0f0f0`) → expects `'#000000'`
    - Test `getContrastTextColor` with a mid-range color near the 4.5:1 boundary
    - Test `shiftColorLuminance` with a positive amount (lightens)
    - Test `shiftColorLuminance` with a negative amount (darkens)
    - Place tests in `features/sale-events/utils/__tests__/color-utils.test.ts`
    - No snapshot or DOM tests — pure function unit tests only
  - [x] 1.2 Create `features/sale-events/utils/color-utils.ts` with two pure helper functions
    - `getContrastTextColor(hex: string): '#ffffff' | '#000000'`
      - Compute relative luminance per WCAG 2.1 formula (linearize each RGB channel, apply 0.2126/0.7152/0.0722 weights)
      - Return `'#ffffff'` when white yields contrast ratio ≥ 4.5:1 against the background; otherwise `'#000000'`
    - `shiftColorLuminance(hex: string, amount: number): string`
      - Parse `hex` → RGB → clamp each channel by `amount` (positive = lighten, negative = darken) → return new hex string
      - `amount` range: −255 to +255; use ±40 as the default accent shift in callers
    - Both functions are pure (no side effects, no imports from the project except types)
    - Export both from `features/sale-events/utils/index.ts` if a barrel exists, or create it
  - [x] 1.3 Update `buildFlyerLayout` in `features/sale-events/services/generate-flyer.service.ts`
    - Import `getContrastTextColor` and `shiftColorLuminance` from `@/features/sale-events/utils/color-utils`
    - At the top of `buildFlyerLayout`, derive `contentColor` once:
      ```ts
      const contentColor = getContrastTextColor(theme.primaryColor);
      ```
    - Change root `div` `backgroundColor` from `theme.backgroundColor` to `theme.primaryColor`
    - Remove the `overlayGradient` `div` entirely (it was a legibility workaround for white backgrounds)
    - Add a new decorative accent `div` below the content layer:
      - `backgroundColor`: `shiftColorLuminance(theme.primaryColor, -40)` (dark accent) or `+40` if background is already dark — let `getContrastTextColor` guide the sign: when `contentColor === '#ffffff'` use `+40` (lighten accent on dark bg), otherwise use `-40`
      - Style as a geometric block (e.g., absolute-positioned bottom strip or circle) — keep it subtle, no SVG or external assets
    - Replace every `theme.textColor` reference in the layout with `contentColor`
    - Replace `theme.primaryColor` on the discount price text with `contentColor` (it was previously the accent color on a white bg; now the bg IS primaryColor, so using primaryColor again would be invisible)
    - Remove all `opacity: 0.75`, `opacity: 0.85`, `opacity: 0.9` overrides on text elements
    - For secondary text lines (dateRange, scopeLine, tagline) that previously used reduced opacity, use explicit alpha when `contentColor` is white: `rgba(255,255,255,0.8)` — do this inline; no new helper needed
  - [x] 1.4 Verify flyer rendering integrity
    - Confirm `generate-flyer.service.ts` has no remaining `theme.backgroundColor` or `theme.textColor` references
    - Confirm `overlayGradient` div is gone
    - Confirm new decorative accent div is present
    - Run the 2–5 tests written in 1.1 and verify they pass
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2–5 tests written in 1.1 pass
- `getContrastTextColor` and `shiftColorLuminance` are pure functions with no side effects
- Flyer root background uses `theme.primaryColor`
- All text in the flyer derives color from `contentColor` (no hardcoded `theme.textColor` or `theme.primaryColor` text references remain)
- No `opacity` overrides on text elements (secondary text uses explicit alpha instead)
- A decorative accent element uses a luminance-shifted variant of `primaryColor`

---

### Area 2: Expired-Product Warning in Campaign Table

#### Task Group 2: Expired-Product Warning Badge
**Dependencies:** None (parallel to Task Group 1)

- [ ] 2.0 Complete expired-product warning badge
  - [ ] 2.1 Write 2–4 focused tests for the data layer change
    - Test that `getSaleEventsData` returns `expiredEventIds` as a `Set<string>`
    - Test that an event whose products have expired batches appears in `expiredEventIds`
    - Test that an event with no expired batches does NOT appear in `expiredEventIds`
    - Test that events with scope `ALL_STORE` (no specific products) do not appear in `expiredEventIds` when there are no expired batches
    - Place tests alongside the existing data tests for `getSaleEventsData`
    - Mock Prisma using the project's existing test mock pattern
  - [ ] 2.2 Update `getSaleEventsData` in `features/sale-events/data/get-sale-events.data.ts`
    - Reuse the expired-batch Prisma filter pattern from `features/product-expiry/data/get-expiry-alert-count.data.ts`:
      `storeId`, `quantity > 0`, `expiryDate lte new Date()` — use `new Date()` as the threshold (not a configurable offset)
    - Run the second Prisma query (`prisma.productBatch.findMany`) after (not nested inside) the existing events query, using `select: { productId: true }` to minimize payload
    - Compute `expiredProductIds: Set<string>` from the batch results in memory
    - Compute `expiredEventIds: Set<string>` by iterating over the fetched events and checking whether any `saleEventProducts[].product.id` belongs to `expiredProductIds`
    - This keeps the query count to 2 (events + batches) — do NOT add a per-event sub-query (no N+1)
    - Do NOT add a `hasExpiredProducts` column to any DB schema or model
    - Return `{ events, expiredEventIds }` (named object) from the function, or adjust the return type to a tuple — whichever is consistent with how the existing callers destructure the result
  - [ ] 2.3 Update `SaleEventsTableProps` and prop threading
    - In `features/sale-events/types/sale-event.types.ts`, add `expiredEventIds: Set<string>` to `SaleEventsTableProps`
    - In the server component that calls `getSaleEventsData` and renders `SaleEventsTable`, destructure `expiredEventIds` from the updated return value and pass it as a prop
    - In `SaleEventsTable`, receive `expiredEventIds` and thread it down to the column renderer for the `name` cell (via closure or direct prop)
  - [ ] 2.4 Add the warning badge to the `name` cell in `SaleEventsTable`
    - Import `AlertTriangle` from `lucide-react`
    - In the `name` cell renderer, render `<AlertTriangle />` inline after the event name button when `expiredEventIds.has(row.original.id)`
    - Style: `className="ml-1 inline-block h-4 w-4 text-amber-500 shrink-0"` (or match the project's warning color convention — check existing uses of `AlertTriangle` in the codebase)
    - No tooltip in V1 (spec explicitly defers this)
    - No changes to the storefront
  - [ ] 2.5 Verify data and UI integration
    - Run the 2–4 tests written in 2.1 and verify they pass
    - Confirm `SaleEventsTableProps` has the new field and no TypeScript errors
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 2.1 pass
- `getSaleEventsData` returns `expiredEventIds: Set<string>` computed with exactly 2 Prisma queries
- `SaleEventsTableProps` includes `expiredEventIds: Set<string>`
- `AlertTriangle` icon renders inline after the event name when the event has at least one expired product
- No DB schema changes; no storefront changes

---

### Area 3: Lazy Product Search in Campaign Form

#### Task Group 3: `useSaleEventProductSearch` Hook and Form Update
**Dependencies:** None (parallel to Task Groups 1 and 2)

- [ ] 3.0 Complete lazy product search in campaign form
  - [ ] 3.1 Write 2–5 focused tests for the new hook
    - Test that the hook does NOT call `getProductsAction` when `query.trim().length < 2`
    - Test that the hook calls `getProductsAction` after the debounce delay when `query.trim().length >= 2`
    - Test that `results` is empty when `query` is empty
    - Test that `isPending` is `true` while a transition is in progress
    - Place tests in `features/sale-events/hooks/__tests__/use-sale-event-product-search.test.ts`
    - Use `jest.useFakeTimers()` to control debounce timing, consistent with how `usePosProductSearch` tests are structured (if they exist)
  - [ ] 3.2 Create `features/sale-events/hooks/use-sale-event-product-search.ts`
    - Port the debounce pattern from `features/sales/hooks/use-pos-product-search.ts` verbatim, then adapt:
      - Remove `branchId` parameter — this hook takes only `storeId: string`
      - Change threshold from whatever the POS uses to `query.trim().length >= 2`
      - Change `pageSize` to `25`
      - Pass `status: 'ACTIVE'` to `getProductsAction`
      - Use `useTransition` for concurrent loading (same as POS hook)
      - Debounce delay: 300 ms
    - Return signature: `{ query, setQuery, results: ProductListItem[], isPending }`
    - Do NOT import or re-export from `use-pos-product-search`; this is a standalone hook
    - Import `getProductsAction` from `@/features/sale-events/actions/` (or wherever it lives — confirm the import path before writing)
  - [ ] 3.3 Update `SaleEventForm` in `features/sale-events/components/sale-event-form.tsx`
    - Remove the `useEffect` block at lines ~124–142 that calls `getProductsAction({ storeId, pageSize: 200 })` and sets `availableProducts`
    - Import and instantiate `useSaleEventProductSearch(storeId)` in the form component
    - Keep `selectedProductIds` state and the `toggleProductId` / `setValue('productIds', ...)` multi-select logic entirely intact — only the data-loading mechanism changes
    - In the product selector section (lines ~272–317), add a text input above the product list:
      - Controlled by `query` / `setQuery` from the hook
      - Placeholder: `"Escribí para buscar productos"`
      - No label required (placeholder is sufficient in V1)
    - Conditional rendering logic:
      - When `query.trim() === ''`: render the placeholder message text (`"Escribí para buscar productos"`) instead of the checkbox list
      - When `isPending`: render a skeleton (reuse the project's existing `Skeleton` component from shadcn/ui) in place of the product list
      - When results are available: map `results` (type `ProductListItem[]`) to `SelectOption[]` (id, name, price) inline, consistent with the mapping previously done in the replaced `useEffect`; render the checkbox list as before
    - Already-selected products that are not in the current search results must remain checked: `selectedProductIds` state is independent of `results` — do not clear selections when the query changes
    - Update any TypeScript types touched by this change (e.g., if `availableProducts` state is removed, remove its type annotation)
  - [ ] 3.4 Verify hook and form integration
    - Confirm the old `useEffect` with `pageSize: 200` is fully removed
    - Confirm no TypeScript errors in `sale-event-form.tsx`
    - Confirm `selectedProductIds` retains checked items across query changes
    - Run the 2–5 tests written in 3.1 and verify they pass
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2–5 tests written in 3.1 pass
- The `useEffect` that loaded all products is removed; `useSaleEventProductSearch` replaces it
- Hook fires only when `query.trim().length >= 2` with 300 ms debounce
- Hook returns `ProductListItem[]` with `pageSize: 25` and `status: 'ACTIVE'`
- A search text input drives `setQuery`; empty state shows placeholder text; pending state shows skeleton
- Multi-select checkboxes and selected state remain unaffected by query changes
- No new types added; `ProductListItem[]` is mapped to `SelectOption[]` inline in the form

---

### Testing

#### Task Group 4: Test Review and Gap Analysis
**Dependencies:** Task Groups 1, 2, 3

- [ ] 4.0 Review existing tests and fill critical gaps only
  - [ ] 4.1 Collect and review all tests written in Task Groups 1–3
    - Review the 2–5 tests from Task Group 1 (color utility functions)
    - Review the 2–4 tests from Task Group 2 (`getSaleEventsData` with `expiredEventIds`)
    - Review the 2–5 tests from Task Group 3 (`useSaleEventProductSearch` hook)
    - Total existing feature tests: approximately 6–14 tests
  - [ ] 4.2 Identify critical gaps for this feature only
    - Check: is the `SaleEventForm` product search integration (query → results → checkbox render) covered?
    - Check: is the case of already-selected products surviving a query change tested?
    - Check: is the flyer layout output tested (i.e., does a smoke test confirm the layout renders without throwing)?
    - Do NOT assess coverage for the full application test suite
    - Skip edge cases, accessibility, and performance unless business-critical
  - [ ] 4.3 Add up to 8 additional strategic tests to fill identified gaps
    - If the form integration (query → results → checkbox render path) is untested, add 1–2 integration tests for `SaleEventForm` using the hook
    - If the selected-product-persistence case is untested, add 1 test
    - If a smoke test for `buildFlyerLayout` output is missing, add 1 test (call it with a dark `primaryColor` and a light one; assert `contentColor` is set correctly)
    - Do NOT write comprehensive coverage; add only the highest-value missing tests
    - Maximum: 8 additional tests total across all three areas
  - [ ] 4.4 Run all feature-specific tests
    - Run ONLY the tests from files touched in Task Groups 1–3 and any added in 4.3
    - Expected total: approximately 14–22 tests maximum
    - Do NOT run the full test suite
    - Verify all pass before marking this task group complete

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 14–22 tests total)
- No more than 8 additional tests added in step 4.3
- Critical user workflows for this feature are covered: flyer renders with correct colors, expired badge shows on correct rows, product search debounces correctly and preserves multi-select state
- Testing is scoped exclusively to this sprint's changes

---

## Execution Order

Recommended implementation sequence (Task Groups 1–3 are independent and can be done in any order or in parallel; Task Group 4 must follow all three):

1. **Task Group 1** — Flyer Generator Theming (color utilities + `buildFlyerLayout` update)
2. **Task Group 2** — Expired-Product Warning Badge (data layer + table UI)
3. **Task Group 3** — Lazy Product Search Hook and Form Update
4. **Task Group 4** — Test Review and Gap Analysis (after all three areas are complete)

> Task Groups 1, 2, and 3 have no shared dependencies and can be worked on simultaneously by different engineers if needed. Task Group 4 is a review-and-close step and must be the last to run.

---

## Key Files Reference

| Area | File Path |
|---|---|
| Color utilities (new) | `features/sale-events/utils/color-utils.ts` |
| Color utils tests (new) | `features/sale-events/utils/__tests__/color-utils.test.ts` |
| Flyer layout service | `features/sale-events/services/generate-flyer.service.ts` |
| Sale events data layer | `features/sale-events/data/get-sale-events.data.ts` |
| Sale events types | `features/sale-events/types/sale-event.types.ts` |
| Sale events table component | `features/sale-events/components/sale-events-table.tsx` |
| Lazy search hook (new) | `features/sale-events/hooks/use-sale-event-product-search.ts` |
| Hook tests (new) | `features/sale-events/hooks/__tests__/use-sale-event-product-search.test.ts` |
| Campaign form component | `features/sale-events/components/sale-event-form.tsx` |
| Reference: POS search hook | `features/sales/hooks/use-pos-product-search.ts` |
| Reference: expiry batch query | `features/product-expiry/data/get-expiry-alert-count.data.ts` |
