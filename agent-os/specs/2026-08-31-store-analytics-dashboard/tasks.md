# Task Breakdown: Store Analytics Dashboard

## Overview

Total Tasks: 32

## Task List

---

### Data Layer

#### Task Group 1: Analytics Data Functions & Types
**Dependencies:** None

- [x] 1.0 Complete the analytics data layer
  - [x] 1.1 Write 2-8 focused tests for the data layer
    - Test `resolveChartGranularity` returns `day` for 7d/30d, `week` for 90d, `month` for 1y/all
    - Test `getAnalyticsKpisData` returns zeroed structure when no orders exist in period
    - Test prior-period date range is computed symmetrically (N days before dateFrom)
    - Test Decimal fields are serialized to `number` before returning (no raw Prisma Decimal in output)
  - [x] 1.2 Create TypeScript types in `features/analytics/types/`
    - `AnalyticsKpis` — `{ revenue, completedOrders, aov, completionRate }` for current and prior period
    - `AnalyticsChartBucket` — `{ bucket: string, revenue: number }`
    - `AnalyticsTopProduct` — `{ productId, productName, imageUrl, totalUnits, totalRevenue }`
    - `AnalyticsChannelBreakdown` — `{ channel, orderCount, revenue }`
    - `AnalyticsFiltersParams` — `{ period, dateFrom, dateTo, branchId }` (mirrors nuqs params)
    - Prop types for all components defined in this file (not inline in component files)
  - [x] 1.3 Create `resolveChartGranularity` pure utility in `features/analytics/utils/`
    - Function signature: `resolveChartGranularity(period, dateFrom, dateTo): 'day' | 'week' | 'month'`
    - Rules: `7d` / `30d` → `day`; `90d` → `week`; `1y` / `all` / `custom` (range > 90 days) → `month`; custom short ranges → `day`
    - Lives in `features/analytics/utils/resolve-chart-granularity.ts`
  - [x] 1.4 Create `computePeriodDates` utility in `features/analytics/utils/`
    - Converts `period` preset string + optional `dateFrom`/`dateTo` into `{ from: Date, to: Date }`
    - Computes symmetric prior-period window: `priorFrom` = `from - N days`, `priorTo` = `from - 1 day`
    - Lives in `features/analytics/utils/compute-period-dates.ts`
  - [x] 1.5 Create `getAnalyticsKpisData` in `features/analytics/data/get-analytics-kpis.data.ts`
    - Parameters: `{ storeId, dateFrom, dateTo, branchId? }`
    - Runs three parallel Prisma queries via `Promise.all`: COMPLETED orders aggregate (revenue + count), non-cancelled count (for completion rate), same two queries for prior period
    - Filters: `lifecycleStatus = COMPLETED` for revenue/count; non-cancelled = exclude `CANCELLED` status
    - Serializes all Decimal `total` fields with `.toNumber()` before returning
    - Returns `{ current: AnalyticsKpis, prior: AnalyticsKpis }`
  - [x] 1.6 Create `getAnalyticsChartData` in `features/analytics/data/get-analytics-chart.data.ts`
    - Parameters: `{ storeId, dateFrom, dateTo, branchId?, granularity: 'day' | 'week' | 'month' }`
    - Uses Prisma `$queryRaw` with `DATE_TRUNC` (PostgreSQL) to bucket revenue by granularity; filters to COMPLETED orders only
    - Falls back to grouping daily raw totals in application code if raw query is not feasible for the granularity
    - Returns `AnalyticsChartBucket[]` sorted ascending by bucket date; Decimal revenue serialized to `number`
    - Optional `branchId` filter applied to the `where` clause
  - [x] 1.7 Create `getAnalyticsTopProductsData` in `features/analytics/data/get-analytics-top-products.data.ts`
    - Parameters: `{ storeId, dateFrom, dateTo, branchId? }`
    - Extends the two-step pattern from `features/sales/data/get-top-products-by-store.data.ts`
    - Groups `OrderItem` by `productId`, filters through joined `order` by `storeId`, date range on `placedAt`/`createdAt`, optional `branchId`
    - `_sum: { quantity, unitPrice }` — revenue computed as `_sum.quantity * _sum.unitPrice` per row
    - Returns top 10 products by revenue descending as `AnalyticsTopProduct[]`; all Decimal values serialized
  - [x] 1.8 Create `getAnalyticsChannelBreakdownData` in `features/analytics/data/get-analytics-channel-breakdown.data.ts`
    - Parameters: `{ storeId, dateFrom, dateTo, branchId? }`
    - Prisma `groupBy` on `channel` field, filtered to `lifecycleStatus = COMPLETED` orders
    - Returns `AnalyticsChannelBreakdown[]` with `orderCount` and `revenue` as `number`
  - [x] 1.9 Ensure data layer tests pass
    - Run ONLY the 2-8 tests written in 1.1
    - Verify utilities return correct granularity and date ranges
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2-8 tests written in 1.1 pass
- All data functions follow `.data.ts` suffix and `*Data` naming convention
- No business logic in data functions; all Decimal fields serialized before return
- Types are defined in `features/analytics/types/` and not inline in component files
- Utility functions are pure and importable independently of Prisma

---

### Server Actions Layer

#### Task Group 2: Analytics Server Actions & Yup Validation
**Dependencies:** Task Group 1

- [x] 2.0 Complete the analytics server actions layer
  - [x] 2.1 Write 2-8 focused tests for server actions
    - Test that calling the KPIs action with a valid `storeId` and `period` returns `ActionResponse` with `hasError: false`
    - Test that invalid/missing `storeId` triggers Yup validation error and returns `hasError: true`
    - Test that chart action correctly passes resolved `granularity` derived from `period` to the data function
  - [x] 2.2 Create Yup validation schemas in `features/analytics/actions/`
    - `getAnalyticsSchema` — validates `{ storeId: string (required), period: string (required), dateFrom: string (optional ISO), dateTo: string (optional ISO), branchId: string (optional) }`
    - Reuse pattern from existing action schemas in the codebase
  - [x] 2.3 Create `getAnalyticsKpisAction` in `features/analytics/actions/get-analytics-kpis.action.ts`
    - Validates input with `getAnalyticsSchema`
    - Calls `computePeriodDates` to resolve concrete date range from `period` + optional custom dates
    - Calls `getAnalyticsKpisData` and returns result via `actionWrapper`
    - No `revalidatePath` — read-only action
  - [x] 2.4 Create `getAnalyticsChartAction` in `features/analytics/actions/get-analytics-chart.action.ts`
    - Validates input; calls `resolveChartGranularity`, then `getAnalyticsChartData`
    - Returns `AnalyticsChartBucket[]` via `actionWrapper`
  - [x] 2.5 Create `getAnalyticsTopProductsAction` in `features/analytics/actions/get-analytics-top-products.action.ts`
    - Validates input; calls `getAnalyticsTopProductsData` via `actionWrapper`
  - [x] 2.6 Create `getAnalyticsChannelBreakdownAction` in `features/analytics/actions/get-analytics-channel-breakdown.action.ts`
    - Validates input; calls `getAnalyticsChannelBreakdownData` via `actionWrapper`
  - [x] 2.7 Ensure server action tests pass
    - Run ONLY the 2-8 tests written in 2.1
    - Verify `actionWrapper` wraps each action and returns normalized `ActionResponse<T>`
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2-8 tests written in 2.1 pass
- All actions wrapped with `actionWrapper`; input validated with Yup before any data call
- No direct Prisma calls inside action files; all delegated to data layer via a service or data function
- Actions are read-only (no `revalidatePath` needed)

---

### Page & Permission Gate

#### Task Group 3: Analytics Page Route & Permission Gate
**Dependencies:** Task Groups 1–2

- [x] 3.0 Complete the analytics page route
  - [x] 3.1 Write 2-8 focused tests for the page permission gate
    - Test that a user without `can_view_reports` and not owner is redirected to `StoreAccessDenied`
    - Test that a user with `can_view_reports` receives the analytics page container
  - [x] 3.2 Create page file at `app/[locale]/(private)/stores/[subdomain]/analytics/page.tsx`
    - Replicates the exact `requireAuth` → `getStoreAccessContextData` → `isOwner || permissions.can_view_reports` → `StoreAccessDenied` guard from `history/page.tsx`
    - `generateMetadata` returns translated page title using `next-intl/server`
    - Fetches branches list via existing branch data function and passes as prop to `AnalyticsFilters`
    - Passes `storeId` and resolved branch list as Server Component props down to child components
    - Uses `ContainerInner` with `flex flex-col gap-4` layout
  - [x] 3.3 Add analytics page link to the store navigation sidebar/menu
    - Follow the same placement pattern as the `/history` link
    - Gate visibility in the nav with the same `isOwner || can_view_reports` check
  - [x] 3.4 Add i18n translation keys for the analytics page
    - Page title, period labels (7d, 30d, 90d, 1y, All time, Custom), KPI card labels, chart axis labels
    - Channel names (POS, Storefront), export button label, "All Branches" label
    - Follow existing `next-intl` key structure in the project's messages files
  - [x] 3.5 Ensure page permission tests pass
    - Run ONLY the 2-8 tests written in 3.1

**Acceptance Criteria:**
- The 2-8 tests written in 3.1 pass
- Access denied renders correctly for unauthorized users
- Authorized users see the page container with no runtime errors
- i18n keys added for all user-facing strings in the analytics feature

---

### Frontend Components

#### Task Group 4: Analytics UI Components
**Dependencies:** Task Group 3

- [x] 4.0 Complete all analytics UI components
  - [x] 4.1 Write 2-8 focused tests for UI components
    - Test `AnalyticsFilters` updates nuqs params when period preset is clicked
    - Test CSV export button produces a download blob with the correct filename pattern
    - Test KPI card renders `$0` and `N/A` when passed zeroed values (empty state)
  - [x] 4.2 Create `AnalyticsFilters` client component in `features/analytics/components/analytics-filters.tsx`
    - `"use client"` directive
    - Uses `useQueryStates` from nuqs with `{ shallow: false }`, following `activity-log-filters.tsx` pattern
    - Params: `period` (default `"30d"`), `dateFrom` (default `""`), `dateTo` (default `""`), `branchId` (default `""`)
    - Renders period preset buttons or `Select` dropdown for the six options (7d / 30d / 90d / 1y / all / custom)
    - When `period` changes away from `custom`, clears `dateFrom` and `dateTo` in the same `setParams` call
    - Selecting "Custom" reveals two `<input type="date">` fields for `dateFrom` / `dateTo`
    - Branch dropdown: shadcn `Select` with "All Branches" as first option, then one item per branch
    - All param updates inside `startTransition`
    - Active-filter badge showing the current period label (follows activity-log pattern)
    - Props type defined in `features/analytics/types/`
  - [x] 4.3 Create `AnalyticsKpiCards` server component in `features/analytics/components/analytics-kpi-cards.tsx`
    - Replicates `BranchInventoryKpisCard` + `BranchStockSummary` two-component composition with `BaseCard` / `BaseCardHeader` / `BaseCardContent`
    - Four cards: Total Revenue, Completed Orders, Average Order Value, Completion Rate
    - Each card shows current value and a trend badge (green positive, red negative percentage vs prior period)
    - AOV displays `$0` when completed orders count is 0; Completion Rate displays `N/A` or `0%` when no non-cancelled orders
    - Revenue formatted via existing `formatCurrency` utility
    - Props type defined in `features/analytics/types/`
  - [x] 4.4 Create `AnalyticsSalesChart` client component in `features/analytics/components/analytics-sales-chart.tsx`
    - `"use client"` directive (Recharts requires it)
    - Uses `ChartContainer` + `BarChart` + `ChartTooltip` + `ChartTooltipContent` from `features/shadcn/components/ui/chart.tsx`
    - Follows the exact pattern from `features/products/components/admin-detail/product-sales-chart.tsx`
    - Single revenue series bar chart; no second overlay line
    - X-axis labels reflect bucket: day name (Mon/Tue), week label (W1 / "Jan W1"), or month abbreviation (Jan)
    - Tooltip shows `formatCurrency(revenue)` for the hovered bucket
    - Empty period: bars at zero height with reduced opacity using same `isEmpty` flag pattern as `product-sales-chart.tsx`
    - Props type defined in `features/analytics/types/`
  - [x] 4.5 Create `AnalyticsTopProducts` server component in `features/analytics/components/analytics-top-products.tsx`
    - Ranked list using `Item` components: product thumbnail + name as label, revenue as primary metric, units as secondary
    - Adapts visual layout from `features/sales/components/pos-top-products.tsx` but as a server-rendered component (no client hook)
    - Renders top 10 rows; empty state shows zeroed list (no CTA)
    - Props type defined in `features/analytics/types/`
  - [x] 4.6 Create `AnalyticsChannelBreakdown` server component in `features/analytics/components/analytics-channel-breakdown.tsx`
    - Two stat tiles: POS and Storefront
    - Uses `Item` with vertical layout following `BranchStockSummary` grid pattern
    - Shows order count and revenue per channel; zeroed display when no data
    - Props type defined in `features/analytics/types/`
  - [x] 4.7 Create `AnalyticsCsvExport` client component in `features/analytics/components/analytics-csv-export.tsx`
    - `"use client"` directive
    - Button in the page header; on click serializes KPI values and chart series to CSV string
    - Triggers download via `Blob` + `URL.createObjectURL` (no server roundtrip)
    - Filename pattern: `analytics-{subdomain}-{period}-{YYYY-MM-DD}.csv`
    - Exported columns: KPI summary rows prepended as labeled fields, then Date / Revenue chart series rows
    - Props: receives already-fetched KPI data and chart data as props; does not call any action
    - Props type defined in `features/analytics/types/`
  - [x] 4.8 Compose all components into the analytics page layout
    - Page Server Component passes fetched data as props to each child component
    - Layout order: `AnalyticsFilters` (top), `AnalyticsKpiCards` (row), `AnalyticsSalesChart` (below KPIs), side-by-side or stacked: `AnalyticsTopProducts` + `AnalyticsChannelBreakdown`
    - `AnalyticsCsvExport` button placed in the page header row alongside the page title
    - Wrap data-fetching sections in `<Suspense>` boundaries so filter changes trigger re-fetches without full page reload
  - [x] 4.9 Apply responsive layout
    - KPI cards: 2-column on mobile, 4-column on desktop (follow `BranchStockSummary` grid breakpoints)
    - Top products and channel breakdown: full-width stacked on mobile, side-by-side on desktop
    - Chart: full-width at all breakpoints
    - Period selector: scrollable button row on mobile, full row on desktop
  - [x] 4.10 Ensure UI component tests pass
    - Run ONLY the 2-8 tests written in 4.1
    - Verify filters update nuqs state, CSV export produces correct blob, KPI empty state renders correctly
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2-8 tests written in 4.1 pass
- All components import props types from `features/analytics/types/`; no inline prop interfaces
- Components call actions only; no direct data function calls from components
- Chart uses only shadcn/ui `ChartContainer` / Recharts — no additional chart libraries installed
- CSV export works client-side with no server roundtrip
- All user-facing strings use next-intl translation keys
- Responsive layout matches existing store pages at mobile/tablet/desktop breakpoints

---

### Testing

#### Task Group 5: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–4

- [x] 5.0 Review existing feature tests and fill critical gaps only
  - [x] 5.1 Review tests from Task Groups 1–4
    - Review the 2-8 tests written for the data layer (Task 1.1)
    - Review the 2-8 tests written for server actions (Task 2.1)
    - Review the 2-8 tests written for the page permission gate (Task 3.1)
    - Review the 2-8 tests written for UI components (Task 4.1)
    - Total existing tests: approximately 8–32 tests
  - [x] 5.2 Analyze test coverage gaps for this feature only
    - Identify critical user workflows that lack coverage: e.g., full filter-change → data-refetch cycle, CSV download with real chart data
    - Focus ONLY on gaps related to this analytics feature — not global app coverage
    - Prioritize end-to-end filter → data → render workflows over additional unit tests
  - [x] 5.3 Write up to 10 additional strategic tests maximum
    - End-to-end: switching period preset clears custom date fields and triggers correct data re-fetch
    - Integration: `getAnalyticsKpisData` + `computePeriodDates` together return correct prior-period window for a 30d preset
    - Integration: branch filter passed through action correctly scopes Prisma query to that branch
    - Do NOT add exhaustive tests for all period combinations or all chart granularities
  - [x] 5.4 Run feature-specific tests only
    - Run ONLY tests related to this analytics feature (tests from 1.1, 2.1, 3.1, 4.1, and 5.3)
    - Expected total: approximately 18–42 tests maximum
    - Do NOT run the entire application test suite
    - Verify all critical user workflows pass

**Acceptance Criteria:**
- All feature-specific tests pass
- Critical workflows covered: permission gate, filter state management, data aggregation, CSV export
- No more than 10 additional tests added beyond those written in task groups 1–4
- Testing focused exclusively on the analytics feature

---

## Execution Order

Recommended implementation sequence:

1. **Data Layer** (Task Group 1) — Establish types, utilities, and Prisma aggregation queries first; everything else depends on the data contracts
2. **Server Actions** (Task Group 2) — Wrap data functions with validation and `actionWrapper`; required before any component can fetch data
3. **Page & Permission Gate** (Task Group 3) — Create the route, enforce `can_view_reports`, add i18n keys; unblocks UI composition
4. **UI Components** (Task Group 4) — Build all components top-to-bottom, then compose into the page; depends on actions being available
5. **Test Review & Gap Analysis** (Task Group 5) — Review and fill critical test gaps once the full feature is assembled

## Key Implementation Notes

- **No new Prisma migrations required** — this feature only reads existing `Order`, `OrderItem`, and related tables; no schema changes needed
- **No new chart libraries** — use only `recharts` via `ChartContainer` / `ChartTooltip` from `features/shadcn/components/ui/chart.tsx`
- **Component call chain** — components call actions; actions call data functions; data functions call Prisma. Never skip layers.
- **Decimal serialization** — every data function must call `.toNumber()` on all Prisma Decimal fields before returning; follow `getStoreOrdersPaginatedData` pattern
- **Props types location** — all component prop interfaces live in `features/analytics/types/`; never inline in component files
- **nuqs state** — `AnalyticsFilters` is the single owner of all URL state; child components receive resolved values as props only
