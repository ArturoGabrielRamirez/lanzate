# Tasks: Store Notifications Center (v1)

## Task 1 — Define StoreNotificationsData type

Create `features/stores/types/notifications.types.ts` with the `StoreNotificationsData` interface containing `nearExpiryCount`, `expiredCount`, `pendingCreditCount`, `openOrderCount`, and `totalCount`.

Export it from `features/stores/types/index.ts` (or whichever barrel is used).

---

## Task 2 — Create getStoreNotificationsData data function

Create `features/stores/data/get-store-notifications.data.ts`.

- Read `StoreAlertSettings.expiryAlertDaysThreshold` for the store, falling back to `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS`.
- Build `thresholdDate` (now + threshold days, end of day) and `now` (current date, start of day) boundary values.
- Run four `prisma.productBatch.count` / `prisma.order.count` queries in parallel via `Promise.all`:
  1. `nearExpiryCount`: `storeId`, `quantity > 0`, `expiryDate > now`, `expiryDate <= thresholdDate`
  2. `expiredCount`: `storeId`, `quantity > 0`, `expiryDate <= now`
  3. `pendingCreditCount`: `storeId`, `holdStatus: 'PENDING_CREDIT'`
  4. `openOrderCount`: `storeId`, `lifecycleStatus: 'OPEN'`, `channel: { not: 'POS' }`
- Compute `totalCount` as the sum.
- Return typed `StoreNotificationsData`.
- Export from `features/stores/data/index.ts`.

---

## Task 3 — Refactor getExpiryAlertCountData

Update `features/product-expiry/data/get-expiry-alert-count.data.ts`:

- Change return type from `Promise<number>` to `Promise<{ nearExpiry: number; expired: number }>`.
- Run two count queries (nearExpiry uses `gt: now` + `lte: thresholdDate`; expired uses `lte: now`).
- Search the codebase for all callers and update them to use the new shape (e.g., operations page, store detail page, any dashboard badge).

---

## Task 4 — Update StoreLayoutData type and getStoreLayoutDataAction

In `features/stores/types/store.ts`:
- Replace `expiryAlertCount: number` with `notificationsData: StoreNotificationsData` in the `StoreLayoutData` interface.

In `features/stores/actions/get-store-layout-data.action.ts`:
- Import `getStoreNotificationsData` from `@/features/stores/data`.
- Remove import of `getExpiryAlertCountData`.
- Replace the single `getExpiryAlertCountData` call with `getStoreNotificationsData(storeId)`.
- Update `formatSuccess` return to `{ storeId, sidebarAccessContext, notificationsData }`.

---

## Task 5 — Remove expiryAlertCount from component prop types

In `features/stores/types/components.ts`:
- Remove `expiryAlertCount?: number` from `StoreTopNavProps`.
- Add `notificationsData: StoreNotificationsData` to `StoreTopNavProps`.
- Remove `expiryAlertCount?: number` from `StoreSideNavProps`.
- Remove `expiryAlertCount?: number` from `StoreAdminSidebarProps`.

---

## Task 6 — Build StoreNotifierButton component

Create `features/stores/components/store-notifier-button.tsx` (client component):

- Props: `notificationsData: StoreNotificationsData`, `subdomain: string`.
- Internal `BellBadge` sub-function: renders `Bell` icon with an absolute-positioned `Badge variant="default"` showing `totalCount` (omitted when 0).
- Internal `NotificationsPanel` sub-function: renders category rows; each row is shown only when its count > 0. Each row contains a small icon, a translated label with count, and is wrapped in a `Link` to the relevant section route. Expired row uses destructive text color.
- Empty state: renders a centered muted paragraph with the "Estás al día" string.
- Desktop wrapper: `Popover` / `PopoverTrigger` / `PopoverContent` (w-80, align="end", p-3). Hidden on mobile.
- Mobile wrapper: `Drawer` / `DrawerTrigger` / `DrawerContent` with `DrawerHeader` and `DrawerTitle`. Hidden on desktop.
- All strings via `useTranslations('store.notifications')`.
- Export from `features/stores/components/index.ts`.

---

## Task 7 — Integrate StoreNotifierButton into StoreTopNav

In `features/stores/components/store-top-nav.tsx`:
- Remove `badge` field from the `TopNavItem` inline interface.
- Remove `badge: expiryAlertCount` from the "operations" item definition.
- Remove the badge `<span>` render inside the tab link.
- Import and render `<StoreNotifierButton notificationsData={notificationsData} subdomain={subdomain} />` after the closing `</nav>` tag, inside the same flex container, with `ml-auto` styling.

---

## Task 8 — Clean up StoreSideNav and getSubNavButtons

In `features/stores/components/store-side-nav.tsx`:
- Remove `expiryAlertCount` from the destructured props.
- Remove it from the `getSubNavButtons` call (pass `{}` or remove the badges argument).

In `features/stores/constants/store-admin-sidebar.constants.ts` (or wherever `getSubNavButtons` is defined):
- Remove the `expiry` badge count parameter from the function signature and all badge rendering for the expiry sub-nav item.

---

## Task 9 — Update store subdomain layout

In `app/[locale]/(private)/stores/[subdomain]/layout.tsx`:
- Destructure `notificationsData` (not `expiryAlertCount`) from `result.payload`.
- Pass `notificationsData={notificationsData}` to `<StoreTopNav>`.
- Remove `expiryAlertCount={expiryAlertCount}` from `<StoreSideNav>` and `<StoreAdminSidebar>` (commented-out one can be ignored).

---

## Task 10 — Add i18n strings

In `messages/es.json`, add under `store`:
```json
"notifications": {
  "title": "Notificaciones",
  "nearExpiry": "{count} {count, plural, one {lote} other {lotes}} por vencer",
  "expired": "{count} {count, plural, one {lote vencido} other {lotes vencidos}}",
  "pendingCredit": "{count} {count, plural, one {lote} other {lotes}} en crédito pendiente",
  "openOrders": "{count} {count, plural, one {orden} other {órdenes}} sin atender",
  "empty": "Estás al día",
  "ariaLabel": "Notificaciones",
  "ariaLabelWithCount": "{count} notificaciones pendientes",
  "close": "Cerrar"
}
```

In `messages/en.json`, add the equivalent English strings under `store.notifications`.

---

## Task 11 — TypeScript and lint validation

Run `bun typecheck` and `bun lint` to confirm no remaining references to `expiryAlertCount` prop on the modified interfaces, no type errors in the new data function or component, and no unused imports.

Fix any reported issues before considering this spec complete.
