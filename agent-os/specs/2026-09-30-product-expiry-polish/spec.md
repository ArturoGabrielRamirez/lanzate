# Specification: Product Expiry Polish

## Goal
Centralize product expiry management by moving the page to `/operations/expiry`, restructuring it with a product-centric two-section layout (tracked table + collapsible untracked panel), adding per-row batch creation via `CreateBatchDialog`, and updating all existing hrefs that reference the old `/products/expiry` route.

## User Stories
- As a store admin, I want a dedicated expiry page under Operations so I can see all tracked products and their batch statuses without navigating into each product individually.
- As a store admin, I want a [+ Lote] button on each tracked product row so I can register a new batch without leaving the expiry page.

## Specific Requirements

**Route migration**
- Create new page at `app/[locale]/(private)/stores/[subdomain]/operations/expiry/page.tsx`
- Replace the body of the old `app/[locale]/(private)/stores/[subdomain]/products/expiry/page.tsx` with a `redirect()` call (from `next/navigation`) to `/${locale}/stores/${subdomain}/operations/expiry`; update params to extract both `locale` and `subdomain`
- Update all hardcoded `/products/expiry` hrefs to `/operations/expiry` in: `admin-panel-section.tsx`, `store-admin-sidebar.constants.tsx`, `store-keyboard-shortcuts-provider.tsx`, and `features/sale-events/components/sale-events-table.tsx` (line ~75, Link inside tooltip)
- No changes to `next.config.ts`; page-level `redirect()` is the codebase pattern
- In `store-admin-sidebar.constants.tsx`: move the expiry sidebar entry from `case 'products':` to `case 'operations':` so the item renders as active when the user is at `/operations/expiry`
- In `store-keyboard-shortcuts-provider.tsx`: the `E` shortcut is currently gated on `segment === 'products'`. Update the guard to `segment === 'products' || segment === 'operations'` so the shortcut continues to work from both sections after the move.

**New page auth and access guard**
- Port the auth + access guard block verbatim from the old `products/expiry/page.tsx`: `requireAuth`, `getStoreAccessContextData`, `canAccess` check (owner or `can_manage_stock`)
- Wrap the page body in `ContainerInner` with `className="grow flex flex-col gap-4"` to match the existing shell

**Two-section layout**
- Top section: "Con seguimiento" heading + tracked products table; always visible
- Bottom section: `Collapsible` (Radix) panel headed "Sin seguimiento (N)"; collapsed by default; N is the live count of untracked products
- Use `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` from `@/features/shadcn/components/ui/collapsible` — same import path used in `basic-info-step.tsx`
- Rotate chevron icon on open/close to signal interactivity; use `useState` for the open flag in the client component

**Data layer — tracked products**
- New function `getProductsWithExpiryTrackingData(storeId: string)` in `features/product-expiry/data/get-products-with-expiry-tracking.data.ts`
- Prisma query: `Product.findMany` where `{ storeId, tracksExpiry: true }`, include `productBatches` filtered to `quantity > 0`, with `branch` select; compute `ExpiryStatus` per batch using the existing status-derivation logic; aggregate worst-case status per product (EXPIRED > NEAR_EXPIRY > OK)
- Return shape: `TrackedProductRow[]` — add this type to `features/product-expiry/types/product-expiry.types.ts`

**Data layer — untracked products**
- New function `getProductsWithoutExpiryTrackingData(storeId: string)` in `features/product-expiry/data/get-products-without-expiry-tracking.data.ts`
- Prisma query: `Product.findMany` where `{ storeId, tracksExpiry: false }`, select `{ id, name }` only
- Return shape: `UntrackedProductRow[]` — add this type to `features/product-expiry/types/product-expiry.types.ts`

**Tracked products table component**
- New client component `features/product-expiry/components/expiry-tracked-section.tsx`
- Receives `TrackedProductRow[]`, `storeId`, `subdomain` as props
- Renders a row per product: product name, active batch count, worst-case `ExpiryStatus` badge via `ExpiryWarningChip`, and a [+ Lote] button (small, secondary)
- Note: `ExpiryWarningChip` renders a dismissible chip with an X button. In a table context this is undesired — the status should stay visible. Wrap the chip output or suppress the dismiss button by passing a no-op `onDismiss` override if the component supports it; otherwise render a plain styled badge using the same `ExpiryStatus` value instead.
- Each row is expandable to reveal per-batch sub-rows (batch code, quantity, expiry date, branch name, `ExpiryWarningChip`)
- Manages `selectedProductId: string | null` and `dialogOpen: boolean` state locally
- Renders a single `CreateBatchDialog` instance at the bottom of the component wired to `selectedProductId` and `dialogOpen`/`setDialogOpen`
- Empty state when `products` is empty: descriptive message, no table chrome

**Untracked products panel component**
- New client component `features/product-expiry/components/expiry-untracked-panel.tsx`
- Receives `UntrackedProductRow[]` as props
- Renders Radix `Collapsible` with header "Sin seguimiento (N)"; if N=0 render a static "all products tracked" message with no collapse toggle
- Panel body: flat list of product names (no actions, no links)

**AdminCard href update**
- In `admin-panel-section.tsx`, change the expiry `AdminCard` `href` prop from `` `/stores/${subdomain}/products/expiry` `` to `` `/stores/${subdomain}/operations/expiry` ``
- No other changes to the card's icon, `iconVariant` logic, title, or subtitle

## Visual Design
No visual assets provided.

## Existing Code to Leverage

**`features/product-expiry/components/create-batch-dialog.tsx`**
- Accepts `storeId`, `subdomain`, `productId`, `open`, `onOpenChange` — use as-is, no internal changes
- Pass `productId` from the clicked product row; let the component handle branch fetching and form state internally

**`features/product-expiry/components/expiry-warning-chip.tsx`**
- Renders EXPIRED / NEAR_EXPIRY / OK chip — reuse for both per-product worst-case badge and per-batch sub-row status

**`features/stores/components/admin-panel-section.tsx` + `admin-card.tsx`**
- The expiry `AdminCard` entry already has correct icon, `iconVariant` amber/slate conditional, and subtitle logic
- Only the `href` prop value needs updating; the existing `expiryAlertCount` flow from `get-store-detail.action.ts` is already correct and requires no changes

**`app/[locale]/(private)/stores/[subdomain]/products/expiry/page.tsx`**
- Existing auth + access guard pattern to port directly into the new page
- Existing `ExpiryPageProps` type can be extended or a new `OperationsExpiryPageProps` created with `{ locale, subdomain }` in params

**`features/product-expiry/data/get-expiry-alert-count.data.ts`**
- Already consumed by the operations page pipeline via `get-store-detail.action.ts`; no changes needed to keep the AdminCard alert count working

## Out of Scope
- Enabling or disabling `tracksExpiry` on a product from this view
- Any changes to `CreateBatchDialog` internals or its props signature
- Modifying how `getExpiryAlertCountData` computes its threshold
- Pagination or filters (status, branch, category) on the new page
- Changes to `BatchFilters`, `BatchTable`, or `BatchListFetcher`
- Analytics or history views for batch expiry
- The existing batch-centric table behavior beyond the redirect
- Any changes to the sidebar badge/count pipeline beyond updating the href
