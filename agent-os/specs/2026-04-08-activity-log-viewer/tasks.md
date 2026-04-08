# Task Breakdown: Activity Log Viewer

## Overview
Total Tasks: 4 groups, ~28 sub-tasks

## Task List

---

### Phase 1: Constants & Order Log Wiring

#### Task Group 1: Extend activity-log constants and wire ORDER log calls
**Dependencies:** None

- [x] 1.0 Complete constants extension and ORDER log wiring
  - [x] 1.1 Write 2–4 focused tests for ORDER log wiring
    - Test that `createPosOrderService` triggers `insertActivityLog` after successful creation
    - Test that `cancelOrderService` triggers `insertActivityLog` after cancellation
    - Tests should mock `insertActivityLog` and verify it is called with the correct `action` and `entityType`
    - Do NOT test the constants file itself — only the wiring behavior
  - [x] 1.2 Add ORDER entries to `features/global/constants/activity-log.constants.ts`
    - Add to `ACTIVITY_ACTIONS`: `ORDER_CREATED`, `ORDER_UPDATED`, `ORDER_COMPLETED`, `ORDER_CANCELLED`
    - Add to `ENTITY_TYPES`: `ORDER`
    - No other changes to this file
  - [x] 1.3 Wire `insertActivityLog` into `features/sales/services/create-pos-order.service.ts`
    - Call after the successful `createPosOrderService` result is returned inside `createPosOrderAction`
    - Use `void insertActivityLog(...)` inside a `try/catch` (fire-and-forget, never throws)
    - Pass `userId`, `storeId`, `action: ACTIVITY_ACTIONS.ORDER_CREATED`, `entityType: ENTITY_TYPES.ORDER`, `entityId: orderId`
    - Include a plain-text `details` string (e.g. `"Order created via POS"`)
    - Wire point: inside `createPosOrderAction` after `createPosOrderService` succeeds
  - [x] 1.4 Wire `insertActivityLog` into `features/sales/services/cancel-order.service.ts`
    - Call at the end of `cancelOrderService` after `updateOrderCancelledData` succeeds
    - Pass `userId: cancelledByUserId`, `action: ACTIVITY_ACTIONS.ORDER_CANCELLED`, `entityType: ENTITY_TYPES.ORDER`, `entityId: orderId`
    - Include a plain-text `details` string (e.g. `"Order cancelled – reason: ${reasonCode}"`)
    - Note: `cancelOrderService` does not have access to `storeId` directly — look up via `order.storeId` which is available from the `findUnique` query already in the service
  - [x] 1.5 Wire `insertActivityLog` into `features/sales/services/add-order-payment.service.ts`
    - Call only when the order reaches fully-paid state (check `updated.paymentStatus === 'PAID'` after `addOrderPaymentData`)
    - Pass `userId`, `action: ACTIVITY_ACTIONS.ORDER_COMPLETED`, `entityType: ENTITY_TYPES.ORDER`, `entityId: orderId`
    - Include a plain-text `details` string (e.g. `"Order marked as fully paid"`)
    - Note: `storeId` is available via `order.storeId` — add it to the `select` on the existing `findFirst` query
  - [x] 1.6 Wire `insertActivityLog` into `features/sales/services/update-order-fulfillment.service.ts`
    - Call when the fulfillment status transitions to its terminal state (DELIVERED / PICKED_UP / DELIVERED for digital)
    - Use the existing `deriveFulfillmentStatus` result: only log when it returns `'COMPLETED'`
    - Pass `userId` (available as `updatedByUserId` in the input), `action: ACTIVITY_ACTIONS.ORDER_UPDATED`, `entityType: ENTITY_TYPES.ORDER`, `entityId: orderId`
    - Include a plain-text `details` string (e.g. `"Fulfillment completed – status: ${subStatusLabel}"`)
  - [x] 1.7 Ensure Phase 1 tests pass
    - Run ONLY the tests written in 1.1
    - Verify no TypeScript errors in the modified constants and service files
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- `ACTIVITY_ACTIONS` and `ENTITY_TYPES` contain the new ORDER entries
- All four order service wiring points call `insertActivityLog` fire-and-forget
- No mutation service throws or changes its return type due to the log wiring

---

### Phase 2: Data & Action Layer

#### Task Group 2: Activity log data function and server action
**Dependencies:** Task Group 1

- [x] 2.0 Complete data and action layer for activity-log feature
  - [x] 2.1 Write 2–4 focused tests for the data and action layer
    - Test that `getActivityLogsData` applies `entityType` filter when provided
    - Test that `getActivityLogsData` applies `dateFrom` / `dateTo` filter when provided
    - Test that `getActivityLogsAction` returns an error when called without authentication
    - Do NOT test cursor pagination exhaustively — just verify `take` and `cursor` are passed through
  - [x] 2.2 Create the feature directory skeleton at `features/activity-log/`
    - Directories: `actions/`, `components/`, `constants/`, `data/`, `types/`, `utils/`
    - Add `index.ts` barrel files (empty for now) in each directory
    - Follow the same layout as `features/products/`
  - [x] 2.3 Create types file `features/activity-log/types/activity-log.types.ts`
    - `ActivityLogEntry`: shape returned by the data function — include all `ActivityLog` fields plus `user: { name: string | null; email: string; image: string | null }`
    - `GetActivityLogsInput`: `{ storeId: string; entityType?: string; dateFrom?: string; dateTo?: string; limit: number; cursor?: string }`
    - `GetActivityLogsResult`: `{ entries: ActivityLogEntry[]; nextCursor: string | null }`
    - `ActivityLogContainerProps`, `ActivityLogFetcherProps`, `ActivityLogEntryCardProps`, `ActivityLogSkeletonProps` — prop types for all components
    - Export all from `types/index.ts`
  - [x] 2.4 Create constants file `features/activity-log/constants/activity-log-ui.constants.ts`
    - `ACTIVITY_LOG_DEFAULTS`: `{ LIMIT: 25, ENTITY_TYPE: '', DATE_FROM: '', DATE_TO: '' }`
    - `ACTIVITY_LOG_LIMIT_OPTIONS`: `[10, 25, 50]`
    - `ACTION_LABELS`: human-readable mapping from every `ACTIVITY_ACTIONS` key to a display string (e.g. `ORDER_CREATED: 'Order created'`)
    - Export from `constants/index.ts`
  - [x] 2.5 Create data function `features/activity-log/data/get-activity-logs.data.ts`
    - Function: `getActivityLogsData(input: GetActivityLogsInput): Promise<GetActivityLogsResult>`
    - Query: `prisma.activityLog.findMany` with `where: { storeId }`, ordered by `createdAt desc`
    - Include `User` relation: `select: { name: true, email: true, image: true }`
    - Apply `where.entityType` filter when `input.entityType` is a non-empty string
    - Apply `where.createdAt` `gte` / `lte` when `dateFrom` / `dateTo` are provided (parse ISO strings to `Date`)
    - Cursor pagination: `take: input.limit + 1`, `skip: cursor ? 1 : 0`, `cursor: cursor ? { id: cursor } : undefined`
    - After fetch: if results length > `input.limit`, pop the last item and set `nextCursor = items[items.length - 1].id`; otherwise `nextCursor = null`
    - Export from `data/index.ts`
  - [x] 2.6 Create server action `features/activity-log/actions/get-activity-logs.action.ts`
    - Mark `'use server'`
    - Use `actionWrapper` (imported from `@/features/global/utils/action-wrapper`)
    - Call `requireAuth` to verify session; pass `storeId` from input to scope the query
    - Validate input with a lightweight Yup schema (storeId required string, entityType optional string, dateFrom/dateTo optional ISO strings, limit positive integer)
    - Delegate to `getActivityLogsData`
    - Return `formatSuccess` with the result
    - Export from `actions/index.ts`
  - [x] 2.7 Ensure Phase 2 tests pass
    - Run ONLY the tests written in 2.1
    - Verify TypeScript compiles across the new files
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2–4 tests written in 2.1 pass
- `getActivityLogsData` correctly filters by `entityType` and date range
- Cursor pagination returns `nextCursor: null` when fewer items than `limit` are returned
- `getActivityLogsAction` requires auth and wraps errors with `actionWrapper`

---

### Phase 3: UI Components & Page

#### Task Group 3: Activity log UI — Fetcher, Container, components, and page wiring
**Dependencies:** Task Group 2

- [x] 3.0 Complete UI layer
  - [x] 3.1 Write 2–4 focused tests for UI components
    - Test that `ActivityLogContainer` renders an entry card for each log entry passed as props
    - Test that the "Clear filters" button appears only when at least one filter is active
    - Test that the "Load More" button is hidden when `nextCursor` is `null`
    - Skip testing nuqs state changes, animations, or the Refresh button pending state
  - [x] 3.2 Create `features/activity-log/utils/params.ts`
    - Function: `parseActivityLogParams(searchParams: Record<string, string | string[] | undefined>): ParsedActivityLogParams`
    - Parse `entityType` (string, default `""`), `dateFrom` (string, default `""`), `dateTo` (string, default `""`), `limit` (integer, default `25`, clamp to `ACTIVITY_LOG_LIMIT_OPTIONS`)
    - Return type `ParsedActivityLogParams` defined in `types/activity-log.types.ts`
    - Follow the exact same safe-parse guard pattern as `features/products/utils/params.ts`
    - Export from `utils/index.ts`
  - [x] 3.3 Create `ActivityLogSkeleton` component at `features/activity-log/components/activity-log-skeleton.tsx`
    - Renders 5 placeholder rows using shadcn/ui `Skeleton`
    - Each row mimics the layout of `ActivityLogEntryCard` (avatar circle, two text lines, badge, timestamp)
    - No props needed; accept optional `ActivityLogSkeletonProps` from types if count customization is desired
  - [x] 3.4 Create `ActivityLogEntryCard` component at `features/activity-log/components/activity-log-entry-card.tsx`
    - Props type: `ActivityLogEntryCardProps` (from `types/activity-log.types.ts`)
    - Layout (left-to-right): `Avatar` (`size="sm"`, `src={entry.user.image}`, `fallback={entry.user.name?.[0] ?? entry.user.email[0]}`) → user name + action label → entity type `Badge` (color-coded by entity type) → truncated `entityId` → `details` string → relative timestamp with full date in a shadcn/ui `Tooltip`
    - Use `Avatar` from `@/features/global/components/avatar/avatar`
    - Use shadcn/ui `Badge`, `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`
    - Derive human-readable action label from `ACTION_LABELS` constant; fall back to the raw `entry.action` string
    - Relative timestamp: use `formatDistanceToNow` from `date-fns` with `{ addSuffix: true }`
    - `entityId` truncation: show first 8 characters + `…` if longer than 8 chars
    - Entity type badge color: define a mapping object (e.g. `ORDER → blue`, `PRODUCT → green`, `BRANCH → orange`, `USER → purple`) with a neutral fallback
  - [x] 3.5 Create `ActivityLogContainer` Client Component at `features/activity-log/components/activity-log-container.tsx`
    - Mark `"use client"`
    - Props type: `ActivityLogContainerProps` (from `types/activity-log.types.ts`) — includes `initialEntries`, `initialNextCursor`, `storeId`, `subdomain`
    - `useQueryStates` from nuqs with params: `entityType: parseAsString.withDefault('')`, `dateFrom: parseAsString.withDefault('')`, `dateTo: parseAsString.withDefault('')`, `limit: parseAsInteger.withDefault(25)` — use `{ shallow: false }`
    - Local state: `entries` (array, initialized from `initialEntries`), `cursor` (string | null, initialized from `initialNextCursor`)
    - `useTransition` for the Refresh button pending state
    - Filter bar (top): `FilterButtons` from `@/features/global/components/filter-buttons/filter-buttons` for `entityType` (options from `ENTITY_TYPES` + an "All" option with value `""`); two shadcn/ui `Input type="date"` for `dateFrom` / `dateTo`; a "Clear filters" shadcn/ui `Button` (variant `"ghost"`) rendered only when `entityType !== '' || dateFrom !== '' || dateTo !== ''`; a Refresh icon `Button` (use `RefreshCw` from lucide-react, show spinner / reduced opacity when `isPending`)
    - When any filter changes: reset `entries` to `[]`, reset `cursor` to `null`, then call `getActivityLogsAction` via `startTransition` and set `entries` to the result
    - Load More section (bottom): shadcn/ui `Select` for limit (options 10 / 25 / 50); a "Load More" shadcn/ui `Button` that calls `getActivityLogsAction` with the current `cursor` and appends results; render "No more entries" text instead of the button when `cursor` is `null`
    - Changing `limit` via the select resets `entries` and `cursor` and re-fetches from the top
    - Wrap the entries list in a `div` that applies `opacity-60 pointer-events-none` when `isPending` (matching the `ProductListContainer` pattern)
    - Empty state: show a neutral message when `entries.length === 0` and not pending
  - [x] 3.6 Create `ActivityLogFetcher` Server Component at `features/activity-log/components/activity-log-fetcher.tsx`
    - Async Server Component (no `"use client"`)
    - Props type: `ActivityLogFetcherProps` — includes `storeId`, `subdomain`, `searchParams`
    - Parse params with `parseActivityLogParams(searchParams)`
    - Call `getActivityLogsAction({ storeId, entityType, dateFrom, dateTo, limit })`
    - On error or missing payload: render an inline error card (same pattern as `ProductListFetcher`)
    - On success: render `<ActivityLogContainer initialEntries={...} initialNextCursor={...} storeId={storeId} subdomain={subdomain} />`
    - Export from `components/index.ts`
  - [x] 3.7 Wire the real page at `app/[locale]/(private)/stores/[subdomain]/history/page.tsx`
    - Replace the `StoreComingSoon` placeholder with the real implementation
    - `generateMetadata` already exists — keep it unchanged
    - Page must: call `requireAuth`, fetch the owned store by subdomain (reuse the same pattern as other store pages in this directory), then render `<Suspense fallback={<ActivityLogSkeleton />}><ActivityLogFetcher storeId={store.id} subdomain={subdomain} searchParams={searchParams} /></Suspense>`
    - Pass `searchParams` prop from the page's props to `ActivityLogFetcher`
    - Import from `@/features/activity-log/components`
  - [x] 3.8 Ensure Phase 3 tests pass
    - Run ONLY the tests written in 3.1
    - Visually verify the page renders in the browser with real data (no TypeScript errors)
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2–4 tests written in 3.1 pass
- The `/stores/[subdomain]/history` page renders the activity log list
- Filter bar controls update the URL via nuqs and reload the list
- "Load More" appends entries and hides when `nextCursor` is `null`
- Refresh button re-fetches the first page and shows a pending state
- "Clear filters" appears only when at least one filter is active
- `ActivityLogEntryCard` shows avatar, user name, action label, entity badge, truncated entityId, details, and relative timestamp

---

### Phase 4: Test Review & Gap Analysis

#### Task Group 4: Review existing tests and fill critical gaps only
**Dependencies:** Task Groups 1–3

- [x] 4.0 Review existing tests and fill critical gaps only
  - [x] 4.1 Review all tests from Task Groups 1–3
    - Review the 2–4 tests written in Task Group 1 (ORDER log wiring)
    - Review the 2–4 tests written in Task Group 2 (data and action layer)
    - Review the 2–4 tests written in Task Group 3 (UI components)
    - Total existing: approximately 6–12 tests
  - [x] 4.2 Analyze coverage gaps for THIS feature only
    - Identify critical user workflows not yet covered:
      - End-to-end: filter by `entityType` → URL updates → Fetcher re-runs → correct entries displayed
      - Cursor pagination: "Load More" correctly sends cursor and appends results without duplicates
      - ORDER log wiring: all four service wiring points each log with the correct `action` constant
    - Focus exclusively on this feature's requirements — do NOT audit the broader test suite
  - [x] 4.3 Write up to 10 additional strategic tests maximum
    - Add tests only for the critical gaps identified in 4.2
    - Suggested targets (adjust based on actual gaps found):
      - Integration: `getActivityLogsData` with cursor returns the correct next page without duplicating the cursor item
      - Integration: `getActivityLogsData` with no filters returns all entries ordered by `createdAt desc`
      - Unit: `parseActivityLogParams` returns defaults when all params are absent
      - Unit: `parseActivityLogParams` clamps an out-of-range `limit` value to the nearest valid option
      - Wiring: `addOrderPaymentService` does NOT log when payment status is not yet `PAID`
      - Wiring: `updateOrderFulfillmentService` does NOT log when fulfillment is not yet in terminal state
    - Do NOT write exhaustive edge-case tests or accessibility tests
  - [x] 4.4 Run feature-specific tests only
    - Run ONLY the tests from Task Groups 1–3 plus the new tests from 4.3
    - Expected total: approximately 16–22 tests maximum
    - Do NOT run the entire application test suite
    - All tests must pass before marking this group complete

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 16–22 tests total)
- Critical ORDER log wiring paths are covered for all four service entry points
- Cursor pagination correctness is verified
- Filter parsing edge cases (missing params, invalid limit) are covered
- No more than 10 additional tests added in this phase

---

## Execution Order

Recommended implementation sequence:
1. Constants & Order Log Wiring (Task Group 1) — no dependencies, unblocks everything
2. Data & Action Layer (Task Group 2) — depends on ORDER constants being present
3. UI Components & Page (Task Group 3) — depends on the action being available
4. Test Review & Gap Analysis (Task Group 4) — depends on all prior groups being complete
