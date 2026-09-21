# Specification: Polish Sprint v0.55

## Goal

Polish the three most recently shipped features — sale-events (v0.52), product-expiry (v0.53), and social-share/flyer (v0.54) — by improving flyer visual design, surfacing expired-product warnings in the campaign table, and replacing the all-at-once product loader in the campaign form with a lazy debounced search.

## User Stories

- As a store admin, I want the generated sale event flyer to use my store's primary color as the background so that the flyer matches my brand identity.
- As a store admin, I want to see a warning indicator on campaign rows that contain expired products so that I can take action before promoting stale inventory.
- As a store admin creating a campaign with specific products, I want to search products by name instead of scrolling through a full list so that I can work efficiently even in stores with hundreds of products.

## Specific Requirements

**Flyer background: replace `backgroundColor` with `primaryColor`**
- In `buildFlyerLayout` inside `generate-flyer.service.ts`, set the root `div` `backgroundColor` to `theme.primaryColor` instead of `theme.backgroundColor`
- Remove the existing `overlayGradient` linear-gradient overlay — it was a legibility workaround for a white background; with `primaryColor` as the base it is no longer needed
- The decorative element should be a separate `div` rendered below the content layer, using a darkened or lightened variant of `primaryColor` (shift luminance by ±15–20%) for a subtle geometric accent; implement this as a pure helper function `shiftColorLuminance(hex: string, amount: number): string`

**WCAG contrast utility for all text**
- Add a pure function `getContrastTextColor(hex: string): '#ffffff' | '#000000'` to a new utility file within `features/sale-events/utils/`
- The function must compute relative luminance per WCAG 2.1 formula and return white or black depending on which yields a contrast ratio ≥ 4.5:1
- Apply this function to derive a single `contentColor` variable at the top of `buildFlyerLayout`, then replace every hardcoded `theme.textColor` reference in the layout with `contentColor`
- The discount text (currently `theme.primaryColor` at font size 120) also moves to `contentColor` — it is now on the `primaryColor` background so using `primaryColor` again would be invisible
- Remove all `opacity: 0.75` / `opacity: 0.85` / `opacity: 0.9` overrides on text elements — they were compensating for a fixed `textColor` value; contrast is now guaranteed by `getContrastTextColor`; use explicit alpha-mixed colors if visual hierarchy is needed (e.g., `rgba(255,255,255,0.8)` for secondary lines when `contentColor` is white)

**Expired-product warning badge in sale events table**
- Add a read-only warning icon (e.g., Lucide `AlertTriangle`) to the `name` cell in `SaleEventsTable` when the event has at least one expired product; position it inline after the event name button
- The data layer decision: extend `getSaleEventsData` to also return a `Set<string>` of event IDs that have at least one expired product, computed via a single `prisma.productBatch.findMany` call (filter: `storeId`, `quantity > 0`, `expiryDate <= now`, select `productId`) then cross-referencing in memory with each event's `saleEventProducts[].product.id`
- This avoids an N+1 join per event and keeps the query count to 2 (events + batches); do NOT add a `hasExpiredProducts` column to the DB schema
- Pass the resulting `expiredEventIds: Set<string>` from the server component (list fetcher) down to `SaleEventsTable` and then to each column renderer via a closure
- Update `SaleEventsTableProps` in `features/sale-events/types/sale-event.types.ts` to add `expiredEventIds: Set<string>`
- The badge is purely informational — no tooltip required in V1, no changes to storefront

**Lazy product search in campaign form**
- Replace the `useEffect` block in `SaleEventForm` that calls `getProductsAction({ storeId, pageSize: 200 })` with a new hook `useSaleEventProductSearch(storeId: string)`
- The hook follows the same debounce pattern as `usePosProductSearch`: 300 ms debounce, fire only when `query.trim().length >= 2`, use `useTransition` for concurrent loading, call `getProductsAction` with `{ storeId, search: query, status: 'ACTIVE', page: 1, pageSize: 25 }`; return `{ query, setQuery, results, isPending }`
- The hook lives in `features/sale-events/hooks/use-sale-event-product-search.ts`
- In the form UI, render a text input above the product list to drive `setQuery`; show an `isPending` skeleton while fetching; when `query` is empty show a placeholder message ("Escribí para buscar productos") instead of rendering the list
- Keep the existing checkbox multi-select pattern (`toggleProductId`, `selectedProductIds`, `setValue('productIds', ...)`) — only the data-loading mechanism changes
- Already-selected products that scroll out of the search results must remain checked; the hook returns results for the current query only, so the form must maintain `selectedProductIds` state independently of what the search returns

**`SelectOption` type and search result mapping**
- The hook returns `ProductListItem[]`; map to `SelectOption[]` (id, name, price) inline in the form component, consistent with the current mapping in the `useEffect` block being replaced
- No new types needed

## Visual Design

No visual assets provided.

## Existing Code to Leverage

**`usePosProductSearch` — `features/sales/hooks/use-pos-product-search.ts`**
- Implements debounced lazy search: 300 ms timeout, `useTransition`, `getProductsAction` with `search` + `pageSize: 20`
- Port this pattern verbatim for `useSaleEventProductSearch`; the only differences are: no `branchId` parameter, threshold of 2+ characters, `pageSize: 25`
- Do not import or reuse the hook directly — the POS hook has single-selection semantics; create a separate adapted hook

**`SaleEventForm` product section — `features/sale-events/components/sale-event-form.tsx`**
- Lines 124–142 contain the `useEffect` that loads all products when scope is `SPECIFIC_PRODUCTS` — this is the exact block to replace
- Lines 272–317 contain the checkbox list UI — keep this UI intact; only the data source changes
- The `toggleProductId` / `selectedProductIds` multi-select state management remains unchanged

**`getSaleEventsData` — `features/sale-events/data/get-sale-events.data.ts`**
- Already does the two necessary includes (`saleEventProducts.product`, `bundle`)
- Add a second query alongside it to fetch expired batch product IDs for the store, then compute the `expiredEventIds` Set before returning; export both from a wrapper or return as a tuple

**`getExpiryAlertCountData` — `features/product-expiry/data/get-expiry-alert-count.data.ts`**
- Shows the exact Prisma filter pattern for expired batches: `storeId`, `quantity > 0`, `expiryDate lte thresholdDate`
- Replicate this filter (with `now` as threshold instead of a configurable offset) in the new batch query inside `getSaleEventsData`

**`buildFlyerLayout` — `features/sale-events/services/generate-flyer.service.ts`**
- All text color references (`theme.textColor`, `theme.primaryColor` on discount) must be replaced with the computed `contentColor`
- The existing `overlayGradient` div and the `backgroundColor: theme.backgroundColor` on the root div are the two spots to change for the theming update

## Out of Scope

- DB schema changes (no new columns or tables)
- General store theming system changes
- Storefront public display of expired-product warnings
- Automatic exclusion of expired products from active campaigns
- Virtual scroll in the product selector
- Tooltip or detail popover on the expired-product warning badge
- Integration deeper than the informational badge between sale-events and product-expiry
- Pricing logic changes
- Mobile drawer variant of the flyer dialog (already implemented)
- Analytics or reporting on expired products in campaigns
