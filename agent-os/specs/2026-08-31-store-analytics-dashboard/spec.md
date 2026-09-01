# Specification: Store Analytics Dashboard

## Goal

Add a `/stores/[subdomain]/analytics` page gated by `can_view_reports` that displays revenue KPIs, a time-bucketed sales chart, top products, and channel breakdown for the selected period and branch, with CSV export.

## User Stories

- As a store owner or employee with report access, I want to see revenue KPIs and trend comparisons for any selected time period so that I can evaluate store performance at a glance.
- As a store manager, I want to filter analytics by branch and export the visible data as CSV so that I can share results with stakeholders.

## Specific Requirements

**Permission gate and page layout**
- Gate using identical pattern to `/history` page: `requireAuth` → `getStoreAccessContextData` → check `isOwner || permissions.can_view_reports` → render `StoreAccessDenied` on failure.
- Page file: `app/[locale]/(private)/stores/[subdomain]/analytics/page.tsx`.
- All new feature code lives in `features/analytics/` (components, actions, data, types, utils, constants).
- Page uses `ContainerInner` with `flex flex-col gap-4` layout, consistent with existing store pages.
- `generateMetadata` returns translated page title via `next-intl/server`.

**URL state management**
- Use `useQueryStates` from nuqs with `{ shallow: false }` following the `activity-log-filters.tsx` pattern.
- Params: `period` (string, default `"30d"`; values: `7d` | `30d` | `90d` | `1y` | `all` | `custom`), `dateFrom` (string ISO date, default `""`), `dateTo` (string ISO date, default `""`), `branchId` (string, default `""`).
- A single `AnalyticsFilters` client component owns all nuqs state and passes resolved values down as props to trigger Suspense re-fetches.
- When `period` changes away from `custom`, clear `dateFrom` and `dateTo` in the same `setParams` call.

**KPI cards**
- Four cards: Total Revenue, Completed Orders, Average Order Value, Completion Rate.
- Revenue = SUM of `total` (Decimal serialized to number) for orders with `lifecycleStatus = COMPLETED` in the period.
- AOV = Revenue / Completed Orders count (show `$0` when count is 0).
- Completion Rate = `(COMPLETED count / non-cancelled count) * 100`, displayed as a percentage.
- Prior period is symmetric: if the current window is N calendar days, the prior period is the N days immediately before `dateFrom`.
- Each card shows a trend badge: green for positive, red for negative percentage change vs. the prior period.
- Use `BaseCard` / `BaseCardHeader` / `BaseCardContent` wrapping an `Item`-based stat cell, following `BranchInventoryKpisCard` + `BranchStockSummary` grid composition.
- Zeroed display ($0, 0, 0%, N/A) when no orders exist in the selected period — no CTA.

**Sales trend chart**
- Recharts `BarChart` inside `ChartContainer` + `ChartTooltip` + `ChartTooltipContent`, following the exact pattern in `product-sales-chart.tsx`.
- Single revenue series; no second overlay line.
- Auto granularity is determined in a pure utility function `resolveChartGranularity(period, dateFrom, dateTo): 'day' | 'week' | 'month'` located in `features/analytics/utils/`: 7d/30d → daily, 90d → weekly, 1y/all → monthly.
- X-axis labels reflect the bucket: day name (Mon/Tue), week label (W1 / "Jan W1"), or month abbreviation (Jan).
- Tooltip shows `formatCurrency(revenue)` for the bucket.
- Empty period renders bars at zero height with reduced opacity (same `isEmpty` flag pattern as `product-sales-chart.tsx`).

**Period selector and branch filter**
- Period selector renders preset buttons or a `Select` dropdown for the six options; selecting "Custom" reveals two `<input type="date">` fields for `dateFrom`/`dateTo`.
- Branch dropdown: single-select `Select` with "All Branches" as the first option, then one item per branch fetched via an action called from the page Server Component and passed as props.
- Both controls live inside the `AnalyticsFilters` client component and update nuqs params inside `startTransition`.
- An active-filter badge showing the current period label follows the activity-log pattern.

**Top products section**
- New data function `getAnalyticsTopProductsData({ storeId, dateFrom, dateTo, branchId? })` in `features/analytics/data/`, extending the `groupBy` pattern of `getTopProductsByStoreData`.
- Aggregate `OrderItem` grouped by `productId`, joined through `order` (filtered by `storeId`, date range on `placedAt`/`createdAt`, optional `branchId`); compute `_sum: { quantity }` and revenue = SUM(quantity * unitPrice) via Prisma `_sum: { unitPrice }` multiplied per row or via a raw aggregation.
- Return top 10 products sorted by revenue descending, each row carrying `productName`, `imageUrl`, `totalUnits`, and `totalRevenue` (number).
- Render as a ranked list using `Item` components: product thumbnail + name as label, revenue as primary metric, units as secondary description; adapt visual layout from `pos-top-products.tsx` but as a server-rendered component (no client hook).

**Channel breakdown**
- New data function `getAnalyticsChannelBreakdownData({ storeId, dateFrom, dateTo, branchId? })` using Prisma `groupBy` on `channel`, filtered to COMPLETED orders, returning `{ channel, orderCount, revenue }[]` serialized as numbers.
- Render as two stat tiles (POS / Storefront) using `Item` with vertical layout, following the `BranchStockSummary` grid pattern.

**New aggregation data layer**
- All new data functions live in `features/analytics/data/` with the `.data.ts` suffix and `*Data` naming convention.
- `getAnalyticsKpisData({ storeId, dateFrom, dateTo, branchId? })`: returns current-period KPIs + prior-period KPIs (computed symmetrically) in one object; use `Promise.all` for parallel Prisma queries.
- `getAnalyticsChartData({ storeId, dateFrom, dateTo, branchId?, granularity })`: returns `{ bucket: string, revenue: number }[]` sorted ascending; use Prisma `$queryRaw` with `DATE_TRUNC` (PostgreSQL) for date bucketing when groupBy cannot express it, or group in application code after fetching raw daily totals.
- Server actions in `features/analytics/actions/` validate input with Yup schemas and wrap with `actionWrapper`; components call actions, never data functions directly.
- All Decimal fields serialized to `number` before returning from data functions (`.toNumber()` pattern from `getStoreOrdersPaginatedData`).

**CSV export**
- Client-side export: a button in the page header that, on click, serializes the last-fetched KPI values and chart series to CSV string, then triggers download via `Blob` + `URL.createObjectURL`.
- Filename pattern: `analytics-{subdomain}-{period}-{YYYY-MM-DD}.csv`.
- Exported columns: Date, Revenue (chart series rows) with KPI summary rows prepended as labeled fields.
- No server roundtrip; the data already present in component state is used directly.

## Existing Code to Leverage

**`features/activity-log/` — permission gate and page pattern**
- The `HistoryPage` in `app/[locale]/(private)/stores/[subdomain]/history/page.tsx` provides the exact `requireAuth` → `getStoreAccessContextData` → `StoreAccessDenied` flow to replicate verbatim for the analytics page.

**`features/activity-log/components/activity-log-filters.tsx` — nuqs filter pattern**
- The `useQueryStates` + `parseAsString` + `useTransition` + `useOptimistic` composition is the reference implementation for `AnalyticsFilters`; replicate the debounce-free variant (no search field here).

**`features/stores/components/branch-inventory-kpis-card.tsx` + `branch-stock-summary.tsx` — KPI card composition**
- `BranchInventoryKpisCard` shows the `BaseCard` / `BaseCardHeader` / `BaseCardContent` wrapper; `BranchStockSummary` shows the 4-column `Item` grid inside. Replicate this two-component composition for the analytics KPI row.

**`features/products/components/admin-detail/product-sales-chart.tsx` — chart pattern**
- Provides the full `ChartContainer` + recharts `BarChart` + `Cell` + `ChartTooltip` + `ChartTooltipContent` wiring, plus the `isEmpty` / `maxRevenue` normalization approach to reuse for the analytics trend chart.

**`features/sales/data/get-top-products-by-store.data.ts` — groupBy aggregation pattern**
- The two-step `orderItem.groupBy` → product lookup pattern is the base to extend for `getAnalyticsTopProductsData`; add date range and `branchId` filters to the `where` clause and include `unitPrice` in `_sum`.

## Out of Scope

- Category performance breakdown (pie chart or top-categories table)
- Multi-branch side-by-side comparison chart
- PDF report generation
- Manual chart granularity toggle (day / week / month selector)
- Customer-level analytics or customer segments
- Lifecycle status breakdown beyond the Completion Rate KPI
- Real-time / polling updates to the dashboard
- Saved or scheduled report delivery
- Storefront embed or public analytics URL
