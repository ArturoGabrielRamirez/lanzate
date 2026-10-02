# Spec Requirements: Product Expiry Polish

## Initial Description

The product expiry feature (already implemented) is too hidden — users can only manage batches (lotes) from inside each individual product's detail page. The goal is to create a centralized `/operations/expiry` view that:

- Shows products WITH expiry tracking enabled and their batches, with status indicators (ACTIVE, NEAR_EXPIRY, EXPIRED)
- Shows products WITHOUT expiry tracking enabled so the admin can see what's missing coverage
- Allows creating new batches (lotes) directly from this view via a popup/dialog, without navigating to each product separately
- Optionally allows enabling expiry tracking for a product directly from this view
- Also add a badge/counter on the admin dashboard showing how many batches are EXPIRED or NEAR_EXPIRY

The current implementation lives in `features/product-expiry/` and the route `/operations/expiry` may already exist as a stub.

## Requirements Discussion

### First Round Questions

**Q1:** Where should the new expiry view live — under `/operations/expiry` (new) or replace the existing `/products/expiry`?
**Answer:** Move the content from `/products/expiry` to `/operations/expiry`, and add a redirect from the old route so existing links don't break.

**Q2:** How should the two product groups (tracked vs untracked) be visually separated on the page?
**Answer:** Two stacked sections — "Con seguimiento" table on top, collapsible "Sin seguimiento (N)" panel below collapsed by default. The N in the heading reflects the untracked product count.

**Q3:** How should batch creation work from this view — inline form, dialog, or navigate away?
**Answer:** Per-row [+ Lote] button on each product row in the tracked table. Clicking it opens the existing `CreateBatchDialog` with `productId` pre-set, so no product picker is needed.

**Q4:** What should the badge/counter in the dashboard look like and where exactly does it go?
**Answer:** An `AdminCard` on the `/operations` home page showing the alert count. `getExpiryAlertCountData` already exists and can be called directly. The current operations page already surfaces this count as subtitle text — the card replaces or supplements that.

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Current expiry page — Path: `app/[locale]/[storeSlug]/admin/products/expiry/page.tsx`
- Feature: Operations home — Path: `app/[locale]/[storeSlug]/admin/operations/page.tsx` — already shows expiry alert count as subtitle text; AdminCard pattern to follow
- Feature: CreateBatchDialog — Path: `features/inventory/components/` — accepts a fixed `productId` prop, no product picker required
- Feature: getExpiryAlertCountData — Path: `features/inventory/data/` — counts batches with `quantity > 0` and `expiryDate <= threshold`; ready to consume from the operations home card
- Model: `Product.tracksExpiry: Boolean` (default `false`) — drives the tracked/untracked split

### Follow-up Questions

None required. All four design decisions were clear and unambiguous.

## Visual Assets

No visual assets provided.

## Requirements Summary

### Functional Requirements

- Relocate the existing expiry management page from `/products/expiry` to `/operations/expiry`
- Add a Next.js redirect so that requests to the old `/products/expiry` route land on `/operations/expiry` without a 404
- The new `/operations/expiry` page has two stacked sections:
  1. **"Con seguimiento"** — a table of all products where `tracksExpiry = true`, showing their batches with status indicators (ACTIVE, NEAR_EXPIRY, EXPIRED)
  2. **"Sin seguimiento (N)"** — a collapsible panel (collapsed by default) listing products where `tracksExpiry = false`; N is the live count
- Each row in the "Con seguimiento" table has a [+ Lote] button that opens `CreateBatchDialog` with `productId` pre-filled; no product selector is shown inside the dialog
- The `/operations` home page gains an `AdminCard` that displays the alert count from `getExpiryAlertCountData` (batches with `quantity > 0` and `expiryDate <= threshold`)
- The existing subtitle text on the operations home that already surfaces this count should be evaluated for removal or consolidation once the card is in place

### Reusability Opportunities

- `CreateBatchDialog` — reuse as-is; pass `productId` prop directly from the row
- `getExpiryAlertCountData` — reuse as-is for the operations home card; no new data function needed
- `AdminCard` component — follow the same pattern already used on the operations home page for the new alert count card
- Existing page data-fetching logic in `app/[locale]/[storeSlug]/admin/products/expiry/page.tsx` — migrate and adapt rather than rewrite

### Scope Boundaries

**In Scope:**
- Move expiry page route from `/products/expiry` to `/operations/expiry` with redirect
- Two-section layout: tracked table on top, untracked collapsible panel below
- Per-row [+ Lote] button opening `CreateBatchDialog` with `productId` pre-set
- `AdminCard` on `/operations` home showing the EXPIRED/NEAR_EXPIRY batch count

**Out of Scope:**
- Enabling expiry tracking for a product directly from this view (mentioned as optional in the raw idea — deferred)
- Any changes to `CreateBatchDialog` internals
- Changes to how `getExpiryAlertCountData` calculates the threshold
- Analytics or history views for batch expiry

### Technical Considerations

- Route migration must be handled via Next.js App Router redirect in `next.config.ts` or a `redirect()` call inside the old page file — confirm which pattern the codebase uses
- The collapsible "Sin seguimiento" panel should use an existing Radix UI primitive (e.g., Collapsible) consistent with the project's component patterns
- `tracksExpiry` field lives on the `Product` model in `prisma/schema.prisma`; the data query for the new page must filter on this field to split the two lists
- File should be named `expiry-page.tsx` (kebab-case) and live under the operations segment: `app/[locale]/[storeSlug]/admin/operations/expiry/page.tsx`
- All imports must use `@/` aliases; no relative imports
- TypeScript strict mode applies — all props and return types must be explicitly typed
