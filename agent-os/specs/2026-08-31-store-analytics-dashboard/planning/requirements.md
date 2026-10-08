# Spec Requirements: Store Analytics Dashboard

## Initial Description

Dashboard de analytics para tiendas en /stores/[subdomain]/analytics. KPIs: revenue total, total órdenes, ticket promedio, tasa de completación. Gráfico de ventas por tiempo (día/semana/mes). Breakdown por canal (POS vs storefront), estado de ciclo de vida, sucursal. Top productos vendidos (cantidad + revenue). Selector de período (últimos 7/30/90 días, mes actual, rango custom). Comparativa con período anterior. Permiso requerido: can_view_reports. Reusar componentes existentes: BranchStockSummary, PosTopProducts/getTopProductsByStoreData, getStoreOrdersPaginatedData para fecha ranges. Construir nuevas queries de agregación en data layer.

## Requirements Discussion

### First Round Questions

**Q1:** For the KPI calculations, I'm assuming "revenue" and "completion rate" only count orders with `lifecycleStatus = COMPLETED`. Should partially-fulfilled or OPEN orders be excluded from KPI totals, or should revenue include all non-cancelled orders?

**Answer:** Revenue: SUM of `total` ONLY for orders where `lifecycleStatus = COMPLETED`. Open/pending excluded. Completion Rate: (COMPLETED orders / Total non-cancelled orders) * 100.

**Q2:** For the sales-over-time chart, I'm assuming the time granularity is automatically determined by the selected period: last 7 days → grouped by day, last 30 days → grouped by day, last 90 days → grouped by week, current month → grouped by day, custom range → determined by range length. Is that correct, or should the user be able to toggle between day/week/month granularity manually?

**Answer:** Automatic granularity based on period — no manual toggle needed. Rules: 7d / 30d → Daily grouping (YYYY-MM-DD). 90d → Weekly grouping. 1Y / All time → Monthly grouping.

**Q3:** For the previous-period comparison, I'm assuming it shows percent-change delta badges on each KPI card (e.g. "+12% vs previous period") but no second line on the sales chart itself (to keep it simple). Should the comparison also appear as an overlay line on the chart, or just as KPI badges?

**Answer:** KPI cards: percentage trend badges (+X% vs previous period), standard green/red indicators. Main chart: single-series only. No overlay line. Comparison handled via KPI badges only.

**Q4:** For the branch dimension, I'm assuming the dashboard is store-wide by default (aggregates all branches) with a branch filter dropdown that lets the user narrow to a single branch. Should branches also be shown in a side-by-side comparison view?

**Answer:** Single-select dropdown: "All Branches" or a specific branch. No side-by-side comparative chart — deferred to V2.

**Q5:** The roadmap item for Analytics also mentions "category performance." Should category breakdown be part of this spec, or deferred to a follow-up sprint?

**Answer:** Deferred to V2.

**Q6:** Should CSV or PDF export be in scope for this spec?

**Answer:** CSV export is INCLUDED in V1 scope (aggregated KPI + chart data). PDF deferred to V2.

**Q7:** What should the page show when there are no orders in the selected period — a full empty state with a CTA, or zeroed-out KPI cards and an empty chart?

**Answer:** Clean zeroed-out display ($0 / empty chart grid) when no data in period. No CTA needed.

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Product Sales Chart — Path: `features/products/components/admin-detail/product-sales-chart.tsx`
  - recharts BarChart pattern using shadcn/ui ChartContainer; reference for chart structure and config shape
- Feature: shadcn Chart primitives — Path: `features/shadcn/components/ui/chart.tsx`
  - ChartContainer, ChartTooltip, ChartTooltipContent; use these exclusively, do not install alternative chart libs
- Feature: POS Top Products — Path: `features/sales/components/pos-top-products.tsx`
  - Existing top-products display component to adapt or reuse for the analytics top-products section
- Feature: Top Products data query — Path: `features/sales/data/get-top-products-by-store.data.ts`
  - Existing Prisma aggregation query for top products; extend or reuse for analytics context
- Feature: Orders paginated query — Path: `features/sales/data/get-store-orders-paginated.data.ts`
  - Existing query with date filter support; reference for date range filtering patterns
- Feature: Branch Inventory KPI Card — Path: `features/stores/components/branch-inventory-kpis-card.tsx`
  - KPI card composition pattern using BaseCard / BaseCardHeader / BaseCardContent; replicate this structure for analytics KPI cards
- Feature: Branch Stock Summary — Path: `features/stores/components/branch-stock-summary.tsx`
  - Summary data display pattern; referenced in raw idea for potential reuse
- Feature: Activity Log — Path: `features/activity-log/`
  - Reference for the `can_view_reports` permission gate, page layout, and filter/URL-state patterns

### Follow-up Questions

No follow-up questions were needed.

## Visual Assets

### Files Provided:

No visual assets provided.

### Visual Insights:

No visual assets to analyze.

## Requirements Summary

### Functional Requirements

- Display four KPI cards: Total Revenue, Completed Orders count, Average Order Value, and Completion Rate
- Revenue KPI: SUM of `total` field for orders with `lifecycleStatus = COMPLETED` only
- Completion Rate KPI: (COMPLETED orders / all non-cancelled orders) * 100
- Each KPI card shows a trend badge with percentage change vs. the equivalent prior period (green for positive, red for negative)
- Display a sales trend line/bar chart showing revenue grouped over time with automatic granularity:
  - 7-day and 30-day periods → daily grouping
  - 90-day period → weekly grouping
  - 1-year and all-time periods → monthly grouping
- Chart is single-series only; no second overlay line for prior period
- Period selector with presets: Last 7 days, Last 30 days, Last 90 days, Last year, All time, and a custom date range picker
- Branch filter: single-select dropdown with "All Branches" as default plus individual branch options
- Top products section: list of top-selling products ranked by revenue and by units sold (quantity), with both metrics shown per product
- Channel breakdown display: differentiate POS vs. storefront orders
- CSV export of the aggregated data visible in the current view (KPI values + chart series data)
- Page is gated behind the `can_view_reports` permission, consistent with the /history page
- When no orders exist in the selected period, display zeroed-out KPI cards ($0, 0 orders, etc.) and an empty chart grid — no call-to-action

### Reusability Opportunities

- Adapt `BranchInventoryKpisCard` / `BaseCard` composition pattern for the four analytics KPI cards
- Reuse `ChartContainer` and `ChartTooltip` from `features/shadcn/components/ui/chart.tsx` for the sales trend chart, following the pattern in `product-sales-chart.tsx`
- Adapt or directly reuse `pos-top-products.tsx` for the top products section
- Extend `get-top-products-by-store.data.ts` for analytics-specific aggregation (revenue + quantity within date range)
- Reference `get-store-orders-paginated.data.ts` for date filter query patterns when building new aggregation queries
- Reference `features/activity-log/` for the `can_view_reports` permission gate implementation and nuqs URL state management pattern

### Scope Boundaries

**In Scope:**
- Route: `/stores/[subdomain]/analytics`
- Four KPI cards with prior-period trend badges
- Sales trend chart (single series, auto granularity)
- Period preset selector + custom date range picker (nuqs URL state)
- Branch filter dropdown (single-select, nuqs URL state)
- Top products table/list (revenue + units)
- Channel breakdown (POS vs. storefront)
- CSV export of aggregated KPI and chart data
- New Prisma aggregation queries in the data layer
- Permission gate: `can_view_reports`
- Zeroed empty state (no CTA)
- i18n strings via next-intl

**Out of Scope (Deferred to V2):**
- Category performance breakdown (pie chart, top categories table)
- Multi-branch side-by-side comparative chart
- PDF report generation
- Manual chart granularity toggle (day / week / month)
- Customer-level analytics

### Technical Considerations

- Use recharts via shadcn/ui ChartContainer — no additional chart libraries
- URL state management via nuqs for period selection, branch filter, and date range — consistent with existing filter patterns
- New aggregation queries must be built in the data layer (`features/sales/data/`) using Prisma groupBy or raw SQL for date-bucketed revenue
- All monetary values formatted via the existing `formatCurrency` utility
- i18n: all user-facing strings via next-intl translation keys
- The previous-period date range is computed symmetrically: if the current period is N days, the prior period is the N days immediately before it
- Automatic chart granularity logic should live in a utility function (not inline in the component) for testability
- Server Components for data fetching; Client Components only for interactive controls (period selector, branch dropdown, export button)
