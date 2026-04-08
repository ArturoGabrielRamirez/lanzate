# Specification: Activity Log Viewer

## Goal

Build a `/stores/[subdomain]/history` admin page that shows the store owner a chronological audit trail of all store activity, using the existing `ActivityLog` model and `insertActivityLog` infrastructure. Complete the log coverage by wiring ORDER actions into order flows.

## User Stories

- As a store owner, I want to see a filterable, paginated list of all activity in my store so that I can audit what happened and when.
- As a store owner, I want each log entry to show who performed the action so that I can identify the actor at a glance.

## Specific Requirements

**Extend activity-log constants with ORDER entries**
- Add `ORDER_CREATED`, `ORDER_UPDATED`, `ORDER_COMPLETED`, `ORDER_CANCELLED` to `ACTIVITY_ACTIONS` in `features/global/constants/activity-log.constants.ts`
- Add `ORDER` to `ENTITY_TYPES` in the same file
- Call `insertActivityLog` (fire-and-forget, void, inside try/catch) in `createPosOrderAction` after successful order creation, `cancelOrderService` after cancellation, `addOrderPaymentService` when an order reaches a fully-paid state, and `updateOrderFulfillmentService` when fulfillment status transitions to completed
- Pass `userId`, `storeId`, `action`, `entityType: ENTITY_TYPES.ORDER`, `entityId: orderId` — include a plain-text `details` string summarizing the change

**Create the `activity-log` feature**
- New feature at `features/activity-log/` following the same directory layout as `features/products/` (actions, components, data, types, utils, constants)
- Page route already exists at `app/[locale]/(private)/stores/[subdomain]/history/page.tsx` — replace the coming-soon placeholder with the real page
- Page passes `searchParams` to an `ActivityLogFetcher` (async Server Component) wrapped in `<Suspense>`

**URL filter state via nuqs**
- Manage filters with `useQueryStates` (same pattern as `ProductListContainer`) in `ActivityLogContainer` (Client Component)
- Params: `entityType` (string, default `""`), `dateFrom` (string ISO date, default `""`), `dateTo` (string ISO date, default `""`), `limit` (integer, default `25`)
- Parse and validate params in `features/activity-log/utils/params.ts` (same approach as `features/products/utils/params.ts`)

**Fetch action and data layer**
- `getActivityLogsAction` in `features/activity-log/actions/` calls a data function, wraps with `actionWrapper`, requires auth
- Data function queries `prisma.activityLog.findMany` for the store, includes the `User` relation (`select: { name, email, image }`)
- Filters: `where.entityType` when set, `where.createdAt gte/lte` when date range is provided
- Results ordered by `createdAt desc`; use cursor-based "load more" with `take: limit` and `skip: 1` / `cursor: { id: lastId }` to avoid offset drift

**ActivityLogFetcher + ActivityLogContainer component pattern**
- `ActivityLogFetcher`: async Server Component — parses `searchParams`, calls `getActivityLogsAction`, passes result to `ActivityLogContainer`
- `ActivityLogContainer`: Client Component with `useQueryStates`; owns filter UI and "Load More" trigger; on "Load More" it calls the action client-side and appends results to local state
- Show a skeleton (`ActivityLogSkeleton`) while the Suspense boundary is loading

**Per-entry display**
- Each log entry shows: user avatar (using `Avatar` from `features/global/components/avatar`), user name, action label (human-readable mapping from `ACTIVITY_ACTIONS`), entity type badge, `entityId` (truncated), `details` string, and relative timestamp (e.g. "3 minutes ago") with full date on hover/tooltip
- Use a `ActivityLogEntryCard` component; entity type is visually distinguished via a color-coded `Badge`

**Filters UI**
- `entityType` filter: use `FilterButtons` from `features/global/components/filter-buttons` — options built from `ENTITY_TYPES` values, plus an "All" option
- Date range: two date inputs (from / to) rendered inline in the filter bar
- Changing any filter resets the loaded list and cursor back to the initial page
- Show a "Clear filters" button when any filter is active (same pattern as `ProductListContainer`)

**Load More pagination with configurable density**
- "Load More" button at the bottom of the list appends the next batch to the already-displayed entries
- Items-per-load selector: 10 / 25 / 50 — rendered as a `Select` next to the "Load More" button; changing it resets the list
- Changing `limit` via the selector updates the nuqs param and resets the cursor; it does NOT call `ListPagination` — this is a standalone load-more pattern, not classic pagination
- Show "No more entries" when the server returns fewer items than `limit`

**Manual refresh**
- Include a "Refresh" icon button in the filter bar that re-fetches the first page and replaces the current list
- Use `useTransition` + `startTransition` to show a pending state on the button (opacity/spinner) without blocking the UI, matching the `isPending` pattern used in `ProductListContainer`
- No automatic polling — manual refresh only

## Existing Code to Leverage

**`features/products/components/product-list-fetcher.tsx` + `product-list-container.tsx`**
- Fetcher/Container split with Server + Client Component is the exact architecture to replicate; Fetcher parses params and fetches, Container owns nuqs state and UI interaction

**`features/products/utils/params.ts`**
- Template for `features/activity-log/utils/params.ts`; same pattern of safe-parse with typed defaults

**`features/global/components/filter-buttons/filter-buttons.tsx`**
- Ready-made single/multi-select filter pill group; use for `entityType` filter; pass options derived from `ENTITY_TYPES` constants

**`features/global/components/avatar/avatar.tsx`**
- Use `Avatar` with `src={user.image}`, `fallback={user.name[0]}`, `size="sm"` for per-entry user attribution

**`features/global/data/insert-activity-log.data.ts`**
- Existing fire-and-forget utility; call with `void insertActivityLog(...)` inside a `try/catch` after successful order mutations in `features/sales/`

## Out of Scope

- Export to CSV or Excel
- Bulk delete of log entries
- Filter by user or employee (no Employee model yet)
- User or employee detail side panel
- Automatic polling or WebSocket real-time updates
- Log entries for non-ORDER entities (products, branches, etc.) — those are already wired; only ORDER wiring is added here
- Any changes to the `ActivityLog` Prisma schema (no migrations needed)
- The `/stores/[subdomain]/operations/employees` page or any employee-related UI
