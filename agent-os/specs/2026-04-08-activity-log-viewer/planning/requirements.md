# Requirements: Activity Log Viewer

## Feature Overview

A page in the store admin that shows the store owner a chronological audit trail of all activity in their store. Uses the existing `ActivityLog` model and `insertActivityLog` infrastructure.

## Confirmed Requirements

### 1. Add ORDER actions to existing log constants
- Add `ORDER_CREATED`, `ORDER_UPDATED`, `ORDER_COMPLETED`, `ORDER_CANCELLED` to `ACTIVITY_ACTIONS`
- Add `ORDER` to `ENTITY_TYPES`
- Wire `insertActivityLog` calls into order creation/update flows

### 2. Date range filter
- Filter logs by date range (from / to)
- URL-based via nuqs (same pattern as products list)

### 3. Filter by log type
- Filter by `entityType` (e.g. PRODUCT, ORDER, BRANCH, etc.)
- Optionally also by specific `action` within a type
- URL-based via nuqs

### 4. User / Employee attribution
- Each log entry displays who performed the action using the `User` relation on `ActivityLog`
- Show user name and avatar inline per log entry
- **No filter by user** — in this phase, there is typically only one user per store (the owner)
- Employee filtering: **coming soon** (no Employee model exists yet)

### 5. User/Employee detail panel
- **Coming soon** — depends on Employee model (not yet available)
- Leave placeholder or omit entirely from this spec

### 6. Real-time or near-real-time display
- Confirmed: include (refresh/refetch strategy TBD in spec)

### 7. Pagination — Load More with configurable density
- Use "Load More" pattern (not classic pagination)
- User can toggle how many items to show (e.g. 10 / 25 / 50 per load)
- Implement if viable for good UX/UI

### 8. Export / bulk actions
- **Out of scope** for this spec — do not include

## Technical Context

- `ActivityLog` schema fields: `id`, `userId`, `storeId`, `action`, `entityType`, `entityId`, `details`, `metadata`, `ipAddress`, `userAgent`, `createdAt`
- Relation to `User` model (name, email, avatar available)
- `insertActivityLog` utility at `features/global/data/insert-activity-log.data.ts`
- Existing actions in `features/global/constants/activity-log.constants.ts`
- URL filter pattern: nuqs `useQueryStates`, same as products list (`features/products/`)
- Sidebar button for this page already exists in store admin
- Page URL pattern: `/stores/[subdomain]/activity` (to confirm)

## Out of Scope

- Export to CSV/Excel
- Bulk delete logs
- Employee filter (no model yet)
- User detail side panel (no model yet)
