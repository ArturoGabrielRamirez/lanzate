# Specification: Store Notifications Center (v1)

## Goal

Replace the `expiryAlertCount` badge workaround on the "Operaciones" tab with a proper bell-icon notification center in the store admin header that aggregates multiple alert types and links directly to the relevant section.

## User Stories

- As a store admin, I want to see a badge count on a bell icon showing how many items need my attention, so I can quickly spot and navigate to any pending issue without scanning every section.
- As a store admin, I want to open a notification panel and see a summary of each alert category with a direct link, so I can go to the right page in one tap.

## Specific Requirements

**StoreNotificationsData type**
- Define in `features/stores/types/notifications.types.ts`
- Shape: `{ nearExpiryCount: number; expiredCount: number; pendingCreditCount: number; openOrderCount: number; totalCount: number }`
- `nearExpiryCount`: batches where `expiryDate > now` AND `expiryDate <= thresholdDate` AND `quantity > 0`
- `expiredCount`: batches where `expiryDate <= now` AND `quantity > 0`
- `pendingCreditCount`: batches where `holdStatus = 'PENDING_CREDIT'` (no quantity filter needed, the hold itself is the alert)
- `openOrderCount`: orders where `lifecycleStatus = 'OPEN'` AND `channel != 'POS'` (online orders awaiting attention; no new schema field needed in v1)
- `totalCount` is the sum of all four counts

**getStoreNotificationsData data function**
- New file: `features/stores/data/get-store-notifications.data.ts`
- Signature: `getStoreNotificationsData(storeId: string): Promise<StoreNotificationsData>`
- Reads `StoreAlertSettings.expiryAlertDaysThreshold` (falls back to `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS = 30`)
- Runs all four Prisma count queries in parallel with `Promise.all`
- Returns the typed `StoreNotificationsData` object including computed `totalCount`
- Exported from `features/stores/data/index.ts`

**Refactor getExpiryAlertCountData**
- Existing function: `features/product-expiry/data/get-expiry-alert-count.data.ts`
- Change return type from `Promise<number>` to `Promise<{ nearExpiry: number; expired: number }>`
- Split single count into two: `nearExpiry` (threshold window, not yet expired) and `expired` (past expiry date)
- Update any existing callers (e.g., store operations page, dashboard badges) to use the new shape
- `getStoreNotificationsData` uses these same split queries internally (does not call `getExpiryAlertCountData` — it builds its own queries to avoid double DB calls)

**getStoreLayoutDataAction update**
- File: `features/stores/actions/get-store-layout-data.action.ts`
- Replace call to `getExpiryAlertCountData` with `getStoreNotificationsData`
- Update return payload: replace `expiryAlertCount` field with `notificationsData: StoreNotificationsData`
- Update `StoreLayoutData` type in `features/stores/types/store.ts` accordingly

**StoreNotifierButton client component**
- New file: `features/stores/components/store-notifier-button.tsx`
- Props: `notificationsData: StoreNotificationsData`, `subdomain: string`
- Renders a `Button variant="ghost" size="icon"` with `Bell` icon (lucide-react) and a primary-color badge overlay showing `totalCount` (hidden when 0)
- Badge uses `variant="default"` (primary color, NOT destructive) — destructive red is reserved for individual expired items inside the panel
- Desktop: Radix UI `Popover` (from `@/features/shadcn/components/ui/popover`) — 320px wide, `align="end"`
- Mobile: `Drawer` (from `@/features/shadcn/components/ui/drawer`) — bottom sheet (follows existing DropDrawer / NotificationBell mobile pattern)
- Panel title: i18n key `store.notifications.title`
- Panel content: up to four category rows, each shown only when count > 0
  - Near expiry row: amber icon, count label, link to `operations` route (expiry section)
  - Expired row: destructive icon/text color, count label, link to `operations` route
  - Pending credit row: info icon, count label, link to `operations` route
  - Open orders row: standard icon, count label, link to `orders` route
- Empty state (all counts are 0): shows a short "Estás al día" text — badge is absent in this state so this panel ideally should not be reachable, but handle it defensively
- Full i18n: all strings via `useTranslations('store.notifications')`

**StoreTopNav integration**
- `StoreTopNavProps` in `features/stores/types/components.ts`: remove `expiryAlertCount?: number`, add `notificationsData: StoreNotificationsData`
- In `store-top-nav.tsx`: remove the `badge` field from `TopNavItem` and all badge rendering inside the tab link
- Place `<StoreNotifierButton>` to the right of the `<nav>` tabs using `ml-auto` inside the same flex container
- `StoreNotifierButton` is only rendered on `hidden lg:block` (desktop) since mobile has its own bottom nav that can hold the bell separately

**StoreSideNav and StoreAdminSidebar cleanup**
- Remove `expiryAlertCount?: number` from `StoreSideNavProps` and `StoreAdminSidebarProps` in `features/stores/types/components.ts`
- Remove the `expiryAlertCount` usage from `StoreSideNav` (no longer passes it into `getSubNavButtons`)
- Update `getSubNavButtons` constants to remove the `expiry` badge count parameter
- The sidebar sub-nav expiry badge is fully replaced by the global notification bell

**Layout wiring**
- `app/[locale]/(private)/stores/[subdomain]/layout.tsx`: destructure `notificationsData` from `result.payload` instead of `expiryAlertCount`
- Pass `notificationsData` to `StoreTopNav` and remove the prop from `StoreSideNav`
- No new server fetch needed — `getStoreLayoutDataAction` already aggregates all data

**i18n strings**
- Add namespace `store.notifications` to `messages/es.json` and `messages/en.json`
- Keys: `title`, `nearExpiry` (with `{count}` interpolation), `expired` (with `{count}`), `pendingCredit` (with `{count}`), `openOrders` (with `{count}`), `empty`, `ariaLabel`, `ariaLabelWithCount` (with `{count}`)
- Spanish copy: natural Argentine Spanish (e.g. "lotes por vencer", "lotes vencidos", "lotes en crédito pendiente", "órdenes sin atender", "Estás al día")

## Visual Design

No mockup provided. Follow the existing pattern from `features/global/components/notification-bell/notification-bell.tsx` for the Popover/Drawer responsive layout. The panel rows should follow the same density as existing `Item` or sidebar nav rows.

## Existing Code to Leverage

**`features/global/components/notification-bell/notification-bell.tsx`**
- Already implements Bell icon + primary badge + Popover (desktop) / Drawer (mobile) responsive pattern
- Reuse the `BellIcon` sub-component approach (bell + absolute-positioned badge overlay)
- Reuse the same Popover and Drawer imports from `@/features/shadcn/components/ui/popover` and `@/features/shadcn/components/ui/drawer`
- Do NOT import or extend `NotificationBell` directly — `StoreNotifierButton` is a store-specific component with a different panel layout (category rows, not per-item avatar/action rows)

**`features/product-expiry/data/get-expiry-alert-count.data.ts`**
- Copy the threshold-reading logic (fetch `StoreAlertSettings`, fall back to `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS`) into `getStoreNotificationsData`
- Adapt the count query by adding a `gt: now` condition for nearExpiry and a `lte: now` condition for expired (instead of a single `lte: thresholdDate` query)

**`features/stores/actions/get-store-layout-data.action.ts`**
- Follow the same `actionWrapper` + `formatSuccess` pattern when updating the action
- Only swap the data call and the return payload shape

**`features/stores/components/store-top-nav.tsx`**
- The flex container and `Container` wrapper are already in place for adding `ml-auto` + `StoreNotifierButton` to the right of the nav items
- Keep all existing tab rendering unchanged; only add the bell at the end and remove the badge from the operations tab

**`prisma/schema.prisma` — Order model**
- Use `lifecycleStatus` field (`OrderLifecycleStatus` enum) and `channel` field (`OrderChannel` enum) for the open-orders count
- `channel` values include `POS` — exclude it to target only online/remote orders that genuinely need attention
- No migration required for v1

## Out of Scope

- Real-time or polling updates — data is fetched server-side on each page load only
- Individual notification items per batch or per order — v1 shows only aggregate counts
- Marking notifications as read or dismissing individual items
- Adding a `claimedByUserId` field to the `Order` model or building a full unclaim/claim workflow
- Mobile bottom-nav bell icon — v1 bell is desktop (`StoreTopNav`) only; mobile users rely on the existing bottom nav sections
- Stock-critical alerts (minimum stock threshold) — deferred to `project_global_notifier_future.md`
- Notification persistence in the database (no `Notification` model)
- Push notifications or email alerts for any of these counts
- New Prisma migrations — all queries use existing schema fields
