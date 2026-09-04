# Task Breakdown: Sale Events (Promotional Campaigns)

## Overview

Total Task Groups: 11
Total Tasks: ~60 sub-tasks

## Task List

---

### Group 1: Database / Schema

#### Task Group 1: Prisma Schema — Models, Enums & Migration
**Dependencies:** None

- [x] 1.0 Complete database schema changes
  - [x] 1.1 Add three new enums to `prisma/schema.prisma`
    - `SaleEventDiscountType`: `PERCENTAGE | FIXED_PRICE | COMBO_PRICE`
    - `SaleEventScope`: `ALL_STORE | SPECIFIC_PRODUCTS | BUNDLE`
    - `SaleEventStatus`: `ACTIVE | PAUSED | ARCHIVED`
    - Follow PascalCase naming used throughout the schema; add `@@map` snake_case aliases on each enum value where applicable
  - [x] 1.2 Add `SaleEvent` model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `name` (String), `discountType` (SaleEventDiscountType), `value` (Decimal(10,2)), `scope` (SaleEventScope), `status` (SaleEventStatus, default `ACTIVE`), `startAt` (DateTime), `endAt` (DateTime?), `storeId` (String FK → Store, onDelete Cascade), `bundleId` (String? FK → ProductBundle, onDelete SetNull)
    - Include `createdAt` and `updatedAt` timestamps
    - Add `@@map("sale_events")`
    - Add `@@index([storeId])`, `@@index([storeId, status])`, `@@index([startAt])`, `@@index([endAt])`
  - [x] 1.3 Add `SaleEventProduct` junction model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `saleEventId` (String FK → SaleEvent, onDelete Cascade), `productId` (String FK → Product, onDelete Cascade)
    - Include `createdAt` timestamp (no `updatedAt` — junction table)
    - Add `@@map("sale_event_products")`
    - Add `@@unique([saleEventId, productId])` to prevent duplicate entries
    - Add `@@index([saleEventId])`, `@@index([productId])`
  - [x] 1.4 Add reverse relations to existing models
    - `Store`: add `saleEvents SaleEvent[]`
    - `Product`: add `saleEventProducts SaleEventProduct[]`
    - `ProductBundle`: add `saleEvents SaleEvent[]` (reverse of the nullable `bundleId` FK on `SaleEvent`)
  - [x] 1.5 Generate and review migration SQL before applying
    - Run `bunx prisma migrate dev --create-only --name add_sale_events` to produce the SQL without applying it
    - Review the generated file in `prisma/migrations/` to confirm correct CREATE TABLE, enum, index, and FK statements
    - Present the SQL to the user and wait for approval before applying
  - [x] 1.6 Apply migration and regenerate the Prisma client
    - Run `bunx prisma migrate dev --name add_sale_events` (after user approval of the SQL)
    - Run `bunx prisma generate` to regenerate TypeScript types
    - Verify `bunx prisma migrate status` shows no pending migrations

**Acceptance Criteria:**
- All three enums exist in schema.prisma with correct members and casing
- `SaleEvent` and `SaleEventProduct` models have correct fields, indexes, and cascade rules
- Reverse relations are added to `Store`, `Product`, and `ProductBundle`
- Migration applies without errors; `@prisma/client` exports `SaleEvent`, `SaleEventProduct`, `SaleEventDiscountType`, `SaleEventScope`, `SaleEventStatus`

---

### Group 2: Types, Constants & Validation Schemas

#### Task Group 2: Feature Types, Constants & Yup Schemas
**Dependencies:** Task Group 1 (requires generated Prisma types)

- [x] 2.0 Complete types, constants, and schemas for the sale-events feature
  - [x] 2.1 Create `features/sale-events/types/sale-event.types.ts`
    - Re-export `SaleEvent`, `SaleEventProduct`, `SaleEventDiscountType`, `SaleEventScope`, `SaleEventStatus` from `@prisma/client`
    - Define `SaleEventWithProducts` using `Prisma.SaleEventGetPayload<{ include: { saleEventProducts: { include: { product: true } }; bundle: true } }>`
    - Define `SaleEventDisplayStatus` union type: `'SCHEDULED' | 'RUNNING' | 'EXPIRED' | 'PAUSED' | 'ARCHIVED'` (computed at read time, never stored)
    - Define component prop types: `SaleEventRowActionsProps`, `SaleEventStatusChipProps`, `SaleEventFiltersProps`, `CreateSaleEventDialogProps`, `EditSaleEventDialogProps`, `SaleEventFormProps`, `SaleEventsTableProps`
    - No inline prop types in component files — all props defined here
    - Export barrel from `features/sale-events/types/index.ts`
  - [x] 2.2 Create `features/sale-events/constants/sale-event.constants.ts`
    - `DISCOUNT_TYPE_LABELS`: record of `SaleEventDiscountType` → Spanish display label (e.g., `PERCENTAGE → 'Porcentaje'`, `FIXED_PRICE → 'Precio fijo'`, `COMBO_PRICE → 'Combo'`)
    - `SCOPE_LABELS`: record of `SaleEventScope` → Spanish display label (e.g., `ALL_STORE → 'Toda la tienda'`, `SPECIFIC_PRODUCTS → 'Productos específicos'`, `BUNDLE → 'Combo de productos'`)
    - `DISPLAY_STATUS_LABELS`: record of `SaleEventDisplayStatus` → Spanish label (e.g., `RUNNING → 'En curso'`, `SCHEDULED → 'Programado'`, `EXPIRED → 'Vencido'`, `PAUSED → 'Pausado'`, `ARCHIVED → 'Archivado'`)
    - `DISPLAY_STATUS_BADGE_VARIANT`: record of `SaleEventDisplayStatus` → badge color variant string (e.g., `RUNNING → 'green'`, `SCHEDULED → 'blue'`, `EXPIRED → 'gray'`, `PAUSED → 'yellow'`, `ARCHIVED → 'gray'`)
    - Export barrel from `features/sale-events/constants/index.ts`
  - [x] 2.3 Create `features/sale-events/schemas/sale-event.schema.ts`
    - Follow the pattern from `features/employees/schemas/employee.schema.ts` (base object spread into create/edit schemas)
    - `baseSaleEventSchema`: validates `name` (required string, trimmed), `discountType` (one of SaleEventDiscountType members), `value` (required number, min 0; max 100 when `discountType = PERCENTAGE`), `scope` (one of SaleEventScope members), `startAt` (required date), `endAt` (optional nullable date; when present must be after `startAt` via `.test()`)
    - `createSaleEventSchema`: spreads `baseSaleEventSchema`, adds `productIds` (array of strings, required and non-empty when `scope === 'SPECIFIC_PRODUCTS'`, ignored otherwise via `.when()`), `bundleId` (string, required when `scope === 'BUNDLE'`, ignored otherwise via `.when()`)
    - `editSaleEventSchema`: same shape as `createSaleEventSchema` (all fields editable after creation)
    - Export inferred input types `CreateSaleEventInput` and `EditSaleEventInput` using `yup.InferType<>`
    - Export barrel from `features/sale-events/schemas/index.ts`

**Acceptance Criteria:**
- All TypeScript types compile without errors against the generated Prisma types
- No inline prop types exist in any component file — all props are imported from `types/`
- Yup schema correctly requires `productIds` only when `scope = SPECIFIC_PRODUCTS` and `bundleId` only when `scope = BUNDLE`
- All constants are fully typed records (no implicit `any`)

---

### Group 3: Core Logic

#### Task Group 3: Derived Status Utility & Pricing Service
**Dependencies:** Task Group 1 (Prisma schema), Task Group 2 (SaleEventDisplayStatus type)

- [x] 3.0 Complete core sale event logic functions
  - [x] 3.1 Create `features/sale-events/utils/derive-sale-event-display-status.ts`
    - Pure function `deriveSaleEventDisplayStatus(event: { status: SaleEventStatus; startAt: Date; endAt: Date | null }): SaleEventDisplayStatus`
    - Logic (evaluated in order):
      - `status === 'PAUSED'` → `'PAUSED'`
      - `status === 'ARCHIVED'` → `'ARCHIVED'`
      - `status === 'ACTIVE'` and `startAt > now` → `'SCHEDULED'`
      - `status === 'ACTIVE'` and `endAt !== null && endAt < now` → `'EXPIRED'`
      - Otherwise (ACTIVE, within window or no `endAt`) → `'RUNNING'`
    - Use `new Date()` for now — no date library dependency, no Prisma imports, no side effects
    - Export from `features/sale-events/utils/index.ts`
  - [x] 3.2 Create `features/sale-events/services/resolve-effective-price.service.ts`
    - Async function `resolveEffectivePrice(variantId: string, storeId: string, cartProductIds?: string[]): Promise<{ effectivePrice: number; eventName: string } | null>`
    - Returns `null` when no active event applies; caller falls back to original price
    - Query steps:
      1. Fetch the variant's current `price` and its `product.allowPromotions` flag from the DB
      2. If `allowPromotions === false`, return `null` immediately
      3. Fetch all currently-running SaleEvents for the store: `status = ACTIVE`, `startAt <= now`, `(endAt IS NULL OR endAt > now)`; include `saleEventProducts` and `bundle.bundleItems`
    - Filter events that target this variant's product:
      - `scope = ALL_STORE`: always included (already excluded `allowPromotions = false` above)
      - `scope = SPECIFIC_PRODUCTS`: included only if the variant's productId is in the event's `saleEventProducts`
      - `scope = BUNDLE` / `discountType = COMBO_PRICE`: included only if `cartProductIds` is provided AND contains every productId in `bundle.bundleItems`; skip entirely when `cartProductIds` is undefined (storefront context)
    - Price calculation per qualifying event:
      - `PERCENTAGE`: `finalPrice = variantPrice * (1 - value / 100)`
      - `FIXED_PRICE`: `finalPrice = value` (as number)
      - `COMBO_PRICE`: `finalPrice = value` (as number, when bundle condition is met)
    - Return the event yielding the lowest `finalPrice` (Best Deal Wins); on a tie, return either
    - Import `prisma` from `@/features/core`
    - Export from `features/sale-events/services/index.ts`

**Acceptance Criteria:**
- `deriveSaleEventDisplayStatus` returns the correct display status for all five logical branches with zero external dependencies
- `resolveEffectivePrice` excludes `allowPromotions = false` products at the first check
- `resolveEffectivePrice` skips COMBO_PRICE events when `cartProductIds` is undefined
- `resolveEffectivePrice` applies Best Deal Wins correctly across overlapping events
- Both functions are importable from their respective index barrels

---

### Group 4: Data Layer

#### Task Group 4: Server-Side Data Fetching Functions
**Dependencies:** Task Group 1 (schema), Task Group 2 (types)

- [x] 4.0 Complete the data layer for sale events
  - [x] 4.1 Create `features/sale-events/data/get-sale-events.data.ts`
    - Function `getSaleEventsData(storeId: string, filters?: { search?: string; status?: SaleEventStatus }): Promise<SaleEventWithProducts[]>`
    - Includes `saleEventProducts` with nested `product` (id, name) and `bundle` (id, name)
    - Applies optional `name` search (`contains`, case-insensitive mode) and `status` filter in the `where` clause
    - Orders by `createdAt desc`
    - Import `prisma` from `@/features/core`
  - [x] 4.2 Create `features/sale-events/data/get-sale-event-by-id.data.ts`
    - Function `getSaleEventByIdData(id: string, storeId: string): Promise<SaleEventWithProducts | null>`
    - Includes full relations needed to pre-populate the edit form
    - Guards with `storeId` in the `where` clause (prevents cross-store access)
  - [x] 4.3 Create `features/sale-events/data/count-active-sale-events.data.ts`
    - Function `countActiveSaleEventsData(storeId: string): Promise<number>`
    - Counts events with `status = ACTIVE`, `startAt <= now`, `(endAt IS NULL OR endAt > now)` — truly RUNNING events only (not SCHEDULED or EXPIRED)
    - Used by the dashboard chip and by `getStoreDetailAction`
  - [x] 4.4 Create `features/sale-events/data/create-sale-event.data.ts`
    - Function `createSaleEventData(storeId: string, input: CreateSaleEventInput): Promise<SaleEvent>`
    - Handles `saleEventProducts` via nested `createMany` when `scope = SPECIFIC_PRODUCTS`
    - Sets `bundleId` when `scope = BUNDLE`; clears it for `ALL_STORE`
    - Omits product/bundle fields for scopes that don't need them
  - [x] 4.5 Create `features/sale-events/data/update-sale-event.data.ts`
    - Function `updateSaleEventData(id: string, storeId: string, input: EditSaleEventInput): Promise<SaleEvent>`
    - Handles `saleEventProducts` replacement via `deleteMany` + `createMany` when `scope = SPECIFIC_PRODUCTS`
    - Clears `saleEventProducts` via `deleteMany` when scope changes away from SPECIFIC_PRODUCTS
    - Clears or sets `bundleId` depending on new scope
    - Guards with `storeId` in `where` clause
  - [x] 4.6 Create `features/sale-events/data/update-sale-event-status.data.ts`
    - Function `updateSaleEventStatusData(id: string, storeId: string, status: SaleEventStatus): Promise<SaleEvent>`
    - Single-field status update; used by pause, resume, and archive actions
  - [x] 4.7 Extend storefront product data queries to attach event pricing
    - Identify the storefront product list query and the product-by-slug query (under `features/products/data/` or `features/storefront/`)
    - After fetching each variant, call `resolveEffectivePrice(variantId, storeId)` (no `cartProductIds` in storefront context — service automatically skips COMBO_PRICE events)
    - Attach `activeEventPrice: number | null` and `activeEventName: string | null` to each variant in the returned data shape
    - For the product card list, derive the card-level "from" price as the lowest `activeEventPrice` across variants (falling back to the lowest base price when no event applies)
    - Do not modify the rendered output here — that is Task Group 9
  - [x] 4.8 Export all data functions from `features/sale-events/data/index.ts`

**Acceptance Criteria:**
- All data functions are fully typed with no `any`
- `getSaleEventsData` applies search and status filters correctly
- `countActiveSaleEventsData` counts only truly-running events (not SCHEDULED or EXPIRED)
- `createSaleEventData` and `updateSaleEventData` handle all three scope transitions correctly
- Storefront queries return `activeEventPrice` and `activeEventName` per variant without breaking existing consumers

---

### Group 5: Server Actions

#### Task Group 5: Server Actions (Mutations & Queries)
**Dependencies:** Task Group 4 (data layer), Task Group 2 (schemas)

- [x] 5.0 Complete server actions for sale events
  - [x] 5.1 Create `features/sale-events/actions/get-sale-events.action.ts`
    - Action `getSaleEventsAction(storeId: string, filters?)` — validates store ownership via `requireAuth` + store-access check, then calls `getSaleEventsData`
    - Serialize Decimal fields (to number/string) and Date fields (to ISO strings) before returning, following the project's existing serialization pattern
    - Return result via `formatSuccess`/`formatError`
  - [x] 5.2 Create `features/sale-events/actions/create-sale-event.action.ts`
    - Action `createSaleEventAction(storeId: string, input: CreateSaleEventInput)`
    - Wrap with `actionWrapper` + `requireAuth`; validate input via `createSaleEventSchema.validate()` before calling the data layer
    - On success: call `revalidatePath` for the promotions page and return `formatSuccess`
    - Follow `invite-employee.action.ts` as the reference pattern
  - [x] 5.3 Create `features/sale-events/actions/update-sale-event.action.ts`
    - Action `updateSaleEventAction(id: string, storeId: string, input: EditSaleEventInput)`
    - Validate ownership, validate input via `editSaleEventSchema`, call `updateSaleEventData`
    - Revalidate the promotions page path on success
  - [x] 5.4 Create `features/sale-events/actions/pause-sale-event.action.ts`
    - Action `pauseSaleEventAction(id: string, storeId: string)`
    - Calls `updateSaleEventStatusData(id, storeId, 'PAUSED')` and revalidates
  - [x] 5.5 Create `features/sale-events/actions/resume-sale-event.action.ts`
    - Action `resumeSaleEventAction(id: string, storeId: string)`
    - Calls `updateSaleEventStatusData(id, storeId, 'ACTIVE')` and revalidates
  - [x] 5.6 Create `features/sale-events/actions/archive-sale-event.action.ts`
    - Action `archiveSaleEventAction(id: string, storeId: string)`
    - Calls `updateSaleEventStatusData(id, storeId, 'ARCHIVED')` and revalidates
  - [x] 5.7 Extend `features/stores/actions/get-store-detail.action.ts`
    - Add `countActiveSaleEventsData(store.id)` to the existing `Promise.all` parallel fetch (alongside `countStoreActiveProductsData` and `countStoreBranchesData`)
    - Add `runningEventsCount: number` to the returned payload shape
    - Import `countActiveSaleEventsData` from `@/features/sale-events/data`
    - Ensure existing consumers of `getStoreDetailAction` are not broken (new field is additive)
  - [x] 5.8 Export all actions from `features/sale-events/actions/index.ts`

**Acceptance Criteria:**
- All actions follow `actionWrapper` + `requireAuth` + `formatSuccess`/`formatError` pattern; no action calls services or data functions from a component
- `createSaleEventAction` and `updateSaleEventAction` return a validation error (not a DB error) when the Yup schema fails
- Pause/resume/archive are separate single-field actions, not form submissions
- `getStoreDetailAction` returns `runningEventsCount` without breaking existing callers

---

### Group 6: Admin UI — Promotions List Page & Filters

#### Task Group 6: Promotions Admin List Page
**Dependencies:** Task Group 5 (server actions), Task Group 2 (types)

- [x] 6.0 Complete the admin promotions list page
  - [x] 6.1 Create `app/[locale]/(private)/stores/[subdomain]/promotions/page.tsx`
    - Async RSC; validates store ownership via `getStoreAccessContextData` (owner-only; redirect or render access-denied for unauthorized roles)
    - Renders `<SaleEventsPageContent storeId={...} subdomain={...} />` as the main content
    - Add the route to the store admin sidebar navigation, following the same pattern used for the employees or analytics pages
  - [x] 6.2 Create `features/sale-events/components/sale-events-page-content.tsx`
    - Client component (`"use client"`) that manages open state for `CreateSaleEventDialog`
    - Renders a page header with the title ("Campañas") and a "Nueva campaña" primary button that opens the dialog (rioplatense label)
    - Renders `<SaleEventFilters>` and `<SaleEventListFetcher>` inside a `<Suspense>` with `<SaleEventListSkeleton>` as fallback
    - Follow `EmployeesPageContent` as the structural reference
  - [x] 6.3 Create `features/sale-events/components/sale-event-list-fetcher.tsx`
    - Async RSC that reads nuqs search params, calls `getSaleEventsAction`, and renders `<SaleEventListContainer events={...} />`
    - If the action fails, render an error state; if no events, pass an empty array to the container
    - Follow `ProductListFetcher` as reference
  - [x] 6.4 Create `features/sale-events/components/sale-event-list-container.tsx`
    - Client component that receives the fetched event array and renders `<SaleEventsTable>`
    - When the array is empty and no filters are active, render an empty-state call-to-action ("Todavía no tenés campañas — ¡Creá una!")
  - [x] 6.5 Create `features/sale-events/components/sale-event-filters.tsx`
    - Client component using `nuqs` `useQueryStates` with `shallow: false`
    - Status filter (Select): All / En curso / Pausado / Archivado — maps display labels to `SaleEventStatus` enum values using `DISPLAY_STATUS_LABELS` constants
    - Search input with debounced write (follow the debounce pattern in `ProductFilters`)
    - On mobile: filter controls collapse into a bottom Drawer (follow `product-filters.tsx` mobile overflow pattern)
  - [x] 6.6 Create `features/sale-events/components/sale-events-table.tsx`
    - Renders a shadcn `Table` on desktop and stacked `BaseCard` items on mobile
    - Columns per row: event name, discount type badge (using `DISCOUNT_TYPE_LABELS`), scope badge (using `SCOPE_LABELS`), display status chip (`<SaleEventStatusChip>`), start date, end date (or "Sin fecha de fin"), row-action menu (`<SaleEventRowActions>`)
    - Derive and pass `SaleEventDisplayStatus` to each row via `deriveSaleEventDisplayStatus`
    - Follow `EmployeesTable` as the structural reference
  - [x] 6.7 Create `features/sale-events/components/sale-event-status-chip.tsx`
    - Receives `SaleEventDisplayStatus` and renders a colored badge/chip
    - Uses `DISPLAY_STATUS_LABELS` and `DISPLAY_STATUS_BADGE_VARIANT` constants for label and color
    - Accept either a pre-computed `displayStatus` prop or raw event fields and compute internally via `deriveSaleEventDisplayStatus`
  - [x] 6.8 Create `features/sale-events/components/sale-event-row-actions.tsx`
    - Dropdown menu with context-aware options:
      - "Editar" — always shown (except for ARCHIVED); opens `EditSaleEventDialog`
      - "Pausar" — shown when display status is RUNNING or SCHEDULED
      - "Reactivar" — shown when display status is PAUSED
      - "Archivar" — shown for non-ARCHIVED events
    - Calls the appropriate server action on selection with loading/disabled state feedback
    - Follow `EmployeeRowActions` as the structural reference
  - [x] 6.9 Create `features/sale-events/components/sale-event-list-skeleton.tsx`
    - Skeleton placeholder rows/cards shown while the RSC fetcher is loading
    - Follow `ProductListSkeleton` for consistency
  - [x] 6.10 Add i18n keys under `store.saleEvents.*` in `es.json`
    - Page title, "Nueva campaña" button, filter labels, status filter options, empty state messages, table column headers, discount type/scope/status display labels, row action labels ("Editar", "Pausar", "Reactivar", "Archivar")
    - Follow rioplatense voseo convention for imperatives

**Acceptance Criteria:**
- Route `/stores/[subdomain]/promotions` renders for store owners; unauthorized users are redirected
- Status and search filters update the URL via nuqs and trigger an RSC re-fetch
- Table shows all required columns with correct badges, chips, and dates
- Row actions menu is context-aware (correct options per display status)
- All strings go through next-intl translation keys; no hardcoded Spanish strings in components

---

### Group 7: Admin UI — Create / Edit Form Dialog

#### Task Group 7: Create & Edit Sale Event Dialog / Drawer
**Dependencies:** Task Group 5 (server actions), Task Group 2 (types + schemas)

- [x] 7.0 Complete the create/edit form dialog
  - [x] 7.1 Create `features/sale-events/components/sale-event-form.tsx`
    - Shared form body (not a dialog wrapper) used by both Create and Edit dialogs; receives `SaleEventFormProps` (defined in `types/`)
    - All field state via `react-hook-form`; validation via `@hookform/resolvers/yup` with the appropriate schema
    - Fields:
      - `name`: text input (required)
      - `discountType`: segmented control or Select using `DISCOUNT_TYPE_LABELS`
      - `value`: numeric input — shows "%" suffix when `discountType = PERCENTAGE`; "$" prefix when `FIXED_PRICE` or `COMBO_PRICE`; watches `discountType` via `useWatch`
      - `scope`: segmented control or Select using `SCOPE_LABELS`
      - `startAt`: date input (required)
      - `endAt`: date input (optional, clearable)
      - `productIds`: product multi-select — conditionally rendered via `useWatch` when `scope === 'SPECIFIC_PRODUCTS'`; loads store products lazily on scope change (reuse an existing products action)
      - `bundleId`: single-select of store's ProductBundles — conditionally rendered when `scope === 'BUNDLE'`; loads bundles lazily on scope change
    - Follow `InviteEmployeeDialog` form layout and field spacing as reference
    - All labels from next-intl keys
  - [x] 7.2 Create `features/sale-events/components/create-sale-event-dialog.tsx`
    - Dialog on desktop, bottom Drawer on mobile (consistent with existing admin design pattern — see `EditEmployeeDialog` for reference)
    - Renders `<SaleEventForm>` with empty default values
    - On submit: calls `createSaleEventAction` via `actionWrapper`; shows toast notification on success/error; closes dialog on success
    - Accepts `storeId`, `subdomain` props
    - Trigger / open state managed by parent (`SaleEventsPageContent`)
    - Dialog title: "Nueva campaña"; submit button: "Crear campaña"
  - [x] 7.3 Create `features/sale-events/components/edit-sale-event-dialog.tsx`
    - Dialog on desktop, bottom Drawer on mobile
    - Pre-populates `<SaleEventForm>` with existing event data (convert Decimal/Date fields appropriately for the form default values)
    - On submit: calls `updateSaleEventAction` via `actionWrapper`
    - Accepts `event: SaleEventWithProducts`, `storeId` props
    - Dialog title: "Editar campaña"; submit button: "Guardar cambios"
  - [x] 7.4 Handle lazy loading of store products for the product multi-select
    - Reuse an existing action that returns the store's product list (do not create a duplicate action)
    - Trigger the load only when `scope` switches to `SPECIFIC_PRODUCTS` — do not fetch on mount
    - Show a loading skeleton inside the multi-select while fetching
  - [x] 7.5 Handle lazy loading of store bundles for the bundle select
    - Reuse an existing bundles action if one exists (check `features/products/actions/` for bundle-related actions)
    - If no suitable action exists, create `features/sale-events/data/get-store-bundles-for-select.data.ts` returning `{ id, name }[]`
    - Trigger load only when `scope` switches to `BUNDLE`
  - [x] 7.6 Add i18n keys under `store.saleEvents.form.*` in `es.json`
    - Field labels, placeholder text, validation error messages, dialog titles, submit button labels
    - Rioplatense voseo for all imperatives (e.g., "Ingresá el nombre", "Seleccioná los productos")

**Acceptance Criteria:**
- The form validates all required fields; Yup conditional validation fires correctly
- `value` field displays the correct unit indicator ("%" or "$") reactively based on `discountType`
- Product multi-select and bundle select appear only for their respective scopes and load lazily
- Dialog uses Dialog on desktop and Drawer on mobile (consistent with existing admin pattern)
- Submit calls the correct server action; success shows a toast and closes the dialog
- `revalidatePath` causes the promotions list to refresh with the new/updated event

---

### Group 8: Store Dashboard Chip / Card

#### Task Group 8: Active Events Count on Admin Dashboard
**Dependencies:** Task Group 5 (extended `getStoreDetailAction`)

- [x] 8.0 Complete the store admin dashboard integration
  - [x] 8.1 Extend `features/stores/components/admin-panel-section.tsx`
    - Add a Promotions `AdminCard` entry to the existing grid alongside Products, Employees, etc.
    - Icon: `Tag` from `lucide-react`
    - Background: orange/amber color consistent with the existing palette choices for other cards
    - Title: "Campañas" (from next-intl key `store.adminPanel.promotions.title`)
    - Subtitle: when `runningEventsCount > 0` → e.g., "2 en curso"; when 0 → "Sin campañas activas"
    - Card links to `/stores/[subdomain]/promotions`
    - Accept `runningEventsCount: number` as a new prop on `AdminPanelSection` (or directly on the card)
  - [x] 8.2 Update the store admin dashboard page to pass `runningEventsCount`
    - The dashboard page already calls `getStoreDetailAction`; consume the new `runningEventsCount` field from the response
    - Pass it down to `<AdminPanelSection>` — no additional DB call needed
  - [x] 8.3 Add i18n keys under `store.adminPanel.*` in `es.json`
    - `store.adminPanel.promotions.title` → "Campañas"
    - `store.adminPanel.promotions.runningCount` → "{count} en curso"
    - `store.adminPanel.promotions.empty` → "Sin campañas activas"

**Acceptance Criteria:**
- The Promotions card appears in the admin dashboard grid
- Subtitle shows the correct running count or the empty call-to-action
- Card links to `/stores/[subdomain]/promotions`
- No additional DB round-trip is introduced (data comes from the extended `getStoreDetailAction`)

---

### Group 9: Storefront Integration

#### Task Group 9: Storefront Price Display & Event Badge
**Dependencies:** Task Group 3 (resolveEffectivePrice service), Task Group 4 (extended storefront queries)

- [x] 9.0 Complete storefront integration
  - [x] 9.1 Extend the prop type for `StorefrontProductCard`
    - In `features/storefront/` types file (or create one if missing), add `activeEventPrice?: number | null` and `activeEventName?: string | null` to the card's prop type
    - No inline prop types in the component file
  - [x] 9.2 Update `features/storefront/components/storefront-product-card.tsx`
    - When `activeEventPrice` is present: render `activeEventPrice` in the accent color as the displayed price; wrap the original `price` in a `<span>` with `line-through` styling
    - When `activeEventName` is present: render an event name badge (e.g., "Promo: Verano 2026") inside the existing `div.absolute.left-2.top-2` overlay, alongside or replacing the existing `isOnSale` badge
    - When neither field is present (or `allowPromotions = false` product — no event data): render exactly as today with no visual change
    - Do not touch the existing badge logic for `isNew`; keep the overlay structure intact
  - [x] 9.3 Apply the same price treatment to the product detail page
    - In the product detail page (`/s/[subdomain]/products/[slug]`) price display section: show `activeEventPrice` with the original crossed out, and render the event name badge
    - Data is already resolved by the extended storefront query (Task Group 4 step 4.7); consume `activeEventPrice` and `activeEventName` from the data shape
  - [x] 9.4 Thread enriched variant data through the storefront product list
    - Ensure `activeEventPrice` and `activeEventName` are passed from the data fetch (storefront query) through any intermediate list containers down to `StorefrontProductCard`
    - For the "starting at" display on multi-variant product cards, derive the displayed price as the lowest `activeEventPrice` across variants (fall back to lowest base price when no event applies to any variant)
  - [x] 9.5 Add i18n keys under `storefront.product.*` in `es.json`
    - `storefront.product.promoBadge` → "Promo: {name}"
    - `storefront.product.originalPrice` → "Precio original: {price}" (for screen-reader accessibility label on the crossed-out price)

**Acceptance Criteria:**
- Products with a running PERCENTAGE or FIXED_PRICE event show crossed-out original price and event price in accent color
- The event name badge appears on both the product card and the product detail page
- Products with `allowPromotions = false` render without any badge or price change
- COMBO_PRICE events do not affect storefront price display (service returns `null` with no `cartProductIds`)
- All new strings go through next-intl translation keys

---

### Group 10: POS Integration

#### Task Group 10: POS Event Price & Cashier Discount Stacking
**Dependencies:** Task Group 3 (resolveEffectivePrice service), Task Group 2 (CartItem type extension)

- [x] 10.0 Complete POS integration
  - [x] 10.1 Extend `CartItem` in `features/sales/types/pos.types.ts`
    - Add `eventPrice?: number` — the resolved effective price from the winning sale event
    - Add `activeEventName?: string` — the display name of the winning event
    - Both fields are optional; when absent, no event applies to that item
  - [x] 10.2 Call `resolveEffectivePrice` when adding a variant to the POS cart
    - Locate the cart item creation path (scan handler, search result selection, or cart context)
    - After resolving the variant, call `resolveEffectivePrice(variantId, storeId, currentCartProductIds)` where `currentCartProductIds` is the list of product IDs already in the cart
    - Attach `eventPrice` and `activeEventName` to the `CartItem` when the service returns a result
    - Re-evaluate COMBO_PRICE eligibility when cart contents change (items are added or removed), since bundle qualification depends on the full cart state
  - [x] 10.3 Update POS cart display for event-priced items
    - In `features/sales/components/pos-cart-items.tsx`: when `item.eventPrice` is set, display `eventPrice` as the unit price and show original `item.price` with `line-through` styling
    - Show `item.activeEventName` as a small badge or subtitle text beneath the item name
    - Ensure quantity × price arithmetic uses `item.eventPrice` when present, `item.price` otherwise
  - [x] 10.4 Update cashier discount stacking logic
    - When `PosSettings.allowCashierDiscounts = true` and `item.eventPrice` is set: the cashier discount percentage is applied to `item.eventPrice` (the already-reduced price), not to `item.price`
    - Enforce `PosSettings.maxDiscountPercent` cap against `item.eventPrice`
    - In the POS checkout form and any receipt/print component, display the discount stack clearly: original price → event price → cashier discount → final price
  - [x] 10.5 Populate `Order.discountTotal` and `OrderItem.lineDiscount` on order creation
    - In `features/sales/services/create-pos-order.service.ts` (or the relevant order creation path):
      - `OrderItem.lineDiscount` = `(item.price - finalUnitPrice) * item.quantity`, where `finalUnitPrice` accounts for both event pricing and any cashier discount stacking
      - `Order.discountTotal` = sum of all `lineDiscount` values across items
      - These fields already exist in the schema — no migration required

**Acceptance Criteria:**
- Adding a variant with an active event to the POS cart shows `eventPrice` as the unit price with the original crossed out
- Cashier discounts are calculated on `eventPrice`, not on the original price
- `maxDiscountPercent` cap applies to the post-event price
- COMBO_PRICE events evaluate correctly: price resolves when all bundle products are in the cart; reverts when any bundle item is removed
- `Order.discountTotal` and `OrderItem.lineDiscount` are populated correctly on order creation

---

### Group 11: Tests

#### Task Group 11: Focused Tests for Critical Sale Event Behaviors
**Dependencies:** Task Groups 1–10 (all feature code must be in place)

- [x] 11.0 Write focused tests covering critical behaviors only
  - [x] 11.1 Write 5 tests for `deriveSaleEventDisplayStatus` (`features/sale-events/__tests__/derive-sale-event-display-status.test.ts`)
    - Test 1: ACTIVE event with `startAt` in the future → `'SCHEDULED'`
    - Test 2: ACTIVE event with `startAt` in the past, no `endAt` → `'RUNNING'`
    - Test 3: ACTIVE event with `startAt` in the past, `endAt` in the past → `'EXPIRED'`
    - Test 4: PAUSED event (any dates) → `'PAUSED'`
    - Test 5: ARCHIVED event (any dates) → `'ARCHIVED'`
  - [x] 11.2 Write 6 tests for `resolveEffectivePrice` (`features/sale-events/__tests__/resolve-effective-price.test.ts`)
    - Mock `prisma` from `@/features/core`
    - Test 1: Product with `allowPromotions = false` → returns `null`
    - Test 2: Single PERCENTAGE event (10% off $100 variant) → returns `effectivePrice: 90`
    - Test 3: Single FIXED_PRICE event → returns `value` as `effectivePrice`
    - Test 4: Two overlapping events targeting the same variant → returns the one with the lower `effectivePrice` (Best Deal Wins)
    - Test 5: COMBO_PRICE event without `cartProductIds` → returns `null` (storefront context exclusion)
    - Test 6: COMBO_PRICE event with `cartProductIds` containing all bundle product IDs → returns correct `effectivePrice`
  - [x] 11.3 Write 3 tests for server actions (`features/sale-events/__tests__/sale-event-actions.test.ts`)
    - Mock `requireAuth` and all data layer functions
    - Test 1: `createSaleEventAction` with valid PERCENTAGE + ALL_STORE input → calls `createSaleEventData` and returns success shape
    - Test 2: `createSaleEventAction` with `scope = SPECIFIC_PRODUCTS` but empty `productIds` → returns validation error without calling the data layer
    - Test 3: `archiveSaleEventAction` → calls `updateSaleEventStatusData` with `'ARCHIVED'` and returns success
  - [x] 11.4 Run only the feature-specific tests and confirm all pass
    - Run `bun test features/sale-events/__tests__/`
    - All 14 tests must pass before marking this group complete
    - Do NOT run the full application test suite at this stage

**Acceptance Criteria:**
- 14 tests total (5 utility + 6 service + 3 action), all passing
- Service tests mock `prisma` — no real DB connection required
- Action tests do not test Yup schema internals — they test the action's observable response shape

---

## Execution Order

Recommended implementation sequence:

| Step | Task Group | Can Start After |
|------|------------|-----------------|
| 1 | Database / Schema (Group 1) | — |
| 2 | Types, Constants & Schemas (Group 2) | Group 1 |
| 3 | Core Logic (Group 3) | Groups 1–2 |
| 4 | Data Layer (Group 4) | Groups 1–3 |
| 5 | Server Actions (Group 5) | Groups 2, 4 |
| 6 | Admin List Page (Group 6) | Group 5 |
| 7 | Admin Form Dialog (Group 7) | Groups 2, 5 |
| 8 | Dashboard Chip (Group 8) | Group 5 |
| 9 | Storefront Integration (Group 9) | Groups 3, 4 |
| 10 | POS Integration (Group 10) | Groups 2, 3 |
| 11 | Tests (Group 11) | Groups 1–10 |

**Parallelization opportunities:**
- Task Groups 6 and 7 can be developed in parallel once Group 5 is complete
- Task Groups 8, 9, and 10 can be developed in parallel once Groups 3–5 are complete
- Task Group 3 (core logic) can be developed immediately after Group 2 since it has no Prisma query dependencies — the utility function is pure and the service only needs generated types to typecheck
