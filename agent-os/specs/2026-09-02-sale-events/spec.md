# Specification: Sale Events (Promotional Campaigns)

## Goal

Allow store owners to create time-bounded promotional campaigns — named events with a discount type (percentage, fixed price, or bundle combo) and a product scope — that are automatically reflected in the storefront, POS, and orders.

## User Stories

- As a store owner, I want to create a sale event with a name, discount type, product scope, and optional end date so that I can run time-limited promotions without touching individual product prices.
- As a buyer, I want to see the promotional price crossed out against the original price with the campaign name on the storefront so that I understand I am getting a deal.
- As a cashier using the POS, I want the event price to be automatically reflected as the base unit price so that manual discounts I apply stack correctly on top.

## Specific Requirements

**SaleEvent Prisma model and migration**
- New model `SaleEvent` with fields: `id`, `name` (String), `discountType` (`SaleEventDiscountType` enum: `PERCENTAGE | FIXED_PRICE | COMBO_PRICE`), `value` (`Decimal(10,2)` — percent 0-100 or fixed monetary amount), `scope` (`SaleEventScope` enum: `ALL_STORE | SPECIFIC_PRODUCTS | BUNDLE`), `status` (`SaleEventStatus` enum: `ACTIVE | PAUSED | ARCHIVED`, default `ACTIVE`), `startAt` (DateTime), `endAt` (DateTime, optional), `storeId`, `bundleId` (optional FK to `ProductBundle`, used when scope = BUNDLE)
- New junction model `SaleEventProduct` with `id`, `saleEventId`, `productId` — only populated when scope = SPECIFIC_PRODUCTS
- New enums: `SaleEventDiscountType`, `SaleEventScope`, `SaleEventStatus`; follow the PascalCase enum naming already used throughout the schema
- Add reverse relations on `Store`, `Product`, and `ProductBundle` following existing conventions (e.g. `saleEvents SaleEvent[]` on Store)
- No changes to `ProductBundle` itself — the `SaleEvent.bundleId` FK provides the validity-window overlay

**Derived display status utility**
- A pure function `deriveSaleEventDisplayStatus(event)` in `features/sale-events/utils/` returning one of four display values: `SCHEDULED` (stored ACTIVE + startAt in future), `RUNNING` (stored ACTIVE + within window), `EXPIRED` (stored ACTIVE + endAt in past), `PAUSED`, or `ARCHIVED`
- This function is used in admin list, status chip, and filter logic; it is never stored
- No server round-trip needed — all inputs (startAt, endAt, status) are present on the fetched event

**Conflict resolution: Best Deal Wins**
- A service function `resolveEffectivePrice(variantId, storeId, cartProductIds?: string[])` in `features/sale-events/services/` that finds all currently-running SaleEvents for the given variant (status = ACTIVE, startAt <= now, endAt IS NULL OR endAt > now), respects `Product.allowPromotions = false` as a hard exclusion, computes each event's effective price, and returns the lowest result
- For PERCENTAGE events: `finalPrice = variantPrice * (1 - value / 100)`; for FIXED_PRICE: `finalPrice = value`; for COMBO_PRICE: only applies when all bundled products are simultaneously present (`cartProductIds` must contain every productId in the bundle's BundleItems)
- Multiple events can overlap; the one yielding the lowest final price wins; a tie returns either winner
- This function is called by storefront product-data fetches and POS cart-item resolution — never called directly from a component

**Feature folder structure**
- New feature at `features/sale-events/` following the established layout: `actions/`, `components/`, `constants/`, `data/`, `schemas/`, `services/`, `types/`, `utils/`
- Types file exports `SaleEvent`, `SaleEventProduct`, derived Prisma payload types, and component prop types — no inline prop types in component files
- Yup schema in `schemas/sale-event.schema.ts` for create and edit forms; reuse the schema composition pattern from `features/employees/schemas/employee.schema.ts` (base object spread into create/edit schemas)

**Admin panel — promotions list page**
- New route `app/[locale]/(private)/stores/[subdomain]/promotions/page.tsx`; page is an async RSC that validates store access via `getStoreAccessContextData` (owner only), fetches events, and passes them down
- List follows the products admin pattern: `SaleEventListFetcher` (async RSC) wrapped in `<Suspense>` inside the page, a client `SaleEventListContainer` with nuqs URL state for status filter and search, and a `SaleEventFilters` client component
- Each row/card shows: event name, discount type badge, scope badge, display status chip, start/end dates, and row-action menu (edit, pause/resume, archive)
- A "Nueva campaña" button in the page header opens `CreateSaleEventDialog`; the same component re-used in edit mode becomes `EditSaleEventDialog` following the employee dialog pattern
- Dialog is a Dialog on desktop, a Drawer on mobile (consistent with the existing design pattern for admin forms)

**Create / Edit form**
- Fields: name, discountType (segmented control or select), value (numeric input — shows "%" suffix for PERCENTAGE, "$" prefix for FIXED_PRICE/COMBO_PRICE), scope (segmented control), date range (startAt required, endAt optional), and a product multi-select shown only when scope = SPECIFIC_PRODUCTS, or a bundle select shown only when scope = BUNDLE
- All form state managed by react-hook-form; validation by the yup schema; submission calls the appropriate server action via `actionWrapper`
- On success, `revalidatePath('/stores/[subdomain]/promotions')` and close the dialog
- Pause/resume and archive are separate single-field update actions (not form submissions) — they flip `status` and revalidate

**Active events chip on store admin dashboard**
- Extend `AdminPanelSection` in `features/stores/components/admin-panel-section.tsx` to add a Promotions `AdminCard` that shows the count of RUNNING events as its subtitle and links to `/stores/[subdomain]/promotions`
- The count is fetched inside `getStoreDetailAction` alongside productCount and branchCount (add an active-events count query to the existing parallel fetch)
- If no active events exist, subtitle shows a neutral call-to-action ("Sin campañas activas")

**Storefront: price display on product card and detail page**
- When a product has an active SaleEvent price, `StorefrontProductCard` must show the event price in the accent color with the original base price crossed out (use `line-through` on the original price `<span>`)
- An event name badge (e.g., "Promo: Verano 2026") replaces or augments the existing `saleBadge` span rendered inside the image overlay
- The same treatment is applied to the product detail page (`/s/[subdomain]/products/[slug]`)
- Storefront product data queries must be extended to resolve and attach `activeEventPrice` and `activeEventName` per variant; the lowest-priced variant drives the "starting at" display; COMBO_PRICE events are excluded from the storefront price display (they resolve only in cart context with full item knowledge)
- `Product.allowPromotions = false` means no badge, no crossed-out price — render exactly as today

**POS: event price as new base**
- When a variant is added to the POS cart via scan or search, call `resolveEffectivePrice` and attach the result as the cart item's displayed unit price; the original price is stored separately for receipt display
- `CartItem` type gains two optional fields: `eventPrice?: number` and `activeEventName?: string`
- If `PosSettings.allowCashierDiscounts = true`, the cashier discount percentage applies to `eventPrice` (the already-discounted amount), capped at `maxDiscountPercent`; the POS checkout form and receipt must reflect this stacking clearly
- `Order.discountTotal` and `OrderItem.lineDiscount` are populated to record the event-originated discount; use the existing fields without schema changes

**i18n and string conventions**
- All new UI strings go through `next-intl` translation keys under `store.saleEvents.*` (admin) and `storefront.product.*` (storefront badge/price)
- Spanish strings follow rioplatense voseo convention (e.g., "Creá una campaña", "Pausá el evento") consistent with the project convention

## Existing Code to Leverage

**`features/employees/` — table + dialog/drawer CRUD pattern**
- The pattern of `EmployeesPageContent` (client wrapper managing open state) + `EmployeesTable` + `InviteEmployeeDialog`/`EditEmployeeDialog` should be replicated for sale events: `SaleEventsPageContent` + `SaleEventsTable` + `CreateSaleEventDialog`/`EditSaleEventDialog`
- Yup schema composition (`baseSchema` spread into create/edit exports) from `employee.schema.ts` should be followed in `sale-event.schema.ts`
- `actionWrapper` + `requireAuth` + `formatSuccess`/`formatError` pattern from `invite-employee.action.ts` applies to all sale event mutations

**`features/products/components/product-filters.tsx` + `product-list-fetcher.tsx` — filter bar + RSC fetcher**
- nuqs `useQueryStates` with `shallow: false` for status + search filters; debounced search write; mobile Drawer for filter overflow — replicate this pattern for `SaleEventFilters`
- Async RSC `SaleEventListFetcher` wrapping `<Suspense>` → async fetch → `SaleEventListContainer` (client) follows the same data-flow as `ProductListFetcher` → `ProductListContainer`

**`features/stores/components/admin-card.tsx` + `admin-panel-section.tsx` — dashboard chip**
- Add a new `AdminCard` entry to the existing 2×2 grid in `AdminPanelSection` for promotions, using an appropriate icon (e.g., `Tag` from lucide-react) and an orange/amber background consistent with the existing palette choices

**`features/storefront/components/storefront-product-card.tsx` — badge overlay**
- The existing badges overlay (`div.absolute.left-2.top-2`) with `span` elements for `isNew` and `isOnSale` is the exact location where an `activeEventName` badge should be rendered; extend the component's data shape to receive `activeEventName` and `eventPrice` props alongside existing variant data

**`features/analytics/` page — Suspense + parallel data fetch pattern**
- The analytics page pattern of fetching multiple data slices in `Promise.all`, passing each to its own RSC section wrapped in `<Suspense>`, should be used for the promotions admin page (event list + active count summary)

## Out of Scope

- Category-scoped SaleEvents (deferred until the Category module is built)
- `feature/product-expiry` — lot/variant expiry tracking
- `feature/social-share` — shareable flyers for social media
- Analytics or reporting dashboards for sale event performance (clicks, conversions, revenue lift)
- Customer-facing promotional landing pages or campaign URLs
- Coupon or voucher codes (separate discount mechanism)
- Automatic reactivation or scheduling of archived events
- Bulk event creation or CSV import of promotional campaigns
- Push notifications or email alerts when a sale event starts or ends
- Per-branch scoping of sale events (V1 applies store-wide)
