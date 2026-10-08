# Specification: Sale Event Social Share Flyer

## Goal

Enable store owners to generate a branded, shareable 1080×1080px PNG flyer for any RUNNING, SCHEDULED, or PAUSED sale event, and download or share it directly from the admin panel.

## User Stories

- As a store owner, I want to generate a branded image flyer for a sale event so that I can share it on Instagram, WhatsApp, and Facebook.
- As a store owner, I want to add a custom tagline to my flyer and preview it before downloading so that I can personalize my promotions.

## Specific Requirements

**Entry Point 1 — Row Actions Dropdown**
- Add a "Generar flyer" item to the `SaleEventRowActions` DropdownMenu, between the edit item and the separator, using the `ImageDown` icon from lucide-react.
- Only show the item when `deriveSaleEventDisplayStatus` returns `RUNNING`, `SCHEDULED`, or `PAUSED`; hide it for `ARCHIVED` and `EXPIRED` events.
- Clicking "Generar flyer" sets local state `flyerOpen = true` and renders `GenerateFlyerDialog` (same pattern as `editOpen` / `EditSaleEventDialog` in the existing component).

**Entry Point 2 — Event Detail Sheet**
- Create a new `SaleEventDetailSheet` component that opens when the user clicks the event name cell in the table.
- The sheet shows read-only event info (name, discount, scope, date range, status chip) and a prominent "Generar flyer" button that opens `GenerateFlyerDialog`.
- Use the same `responsive="drawer-mobile"` pattern as `EditSaleEventDialog`, with a Sheet (not a Dialog) as the wrapper since it contains read-only information, not a form.
- Add prop type `SaleEventDetailSheetProps` to `features/sale-events/types/sale-event.types.ts`.

**GenerateFlyerDialog Component**
- Create `features/sale-events/components/generate-flyer-dialog.tsx` as a `'use client'` component.
- The Dialog opens and immediately fetches the flyer PNG from the API using the default tagline; shows a loading skeleton while generating.
- Contains: a preview `<img>` (Blob URL or `data:image/png;base64,…`), a tagline `<input>` (max 50 characters) pre-filled with `"¡Aprovéchalo antes que se agote!"`, a "Actualizar" button to re-fetch with the new tagline (debounced 600 ms on input change is optional; a manual button is sufficient for V1), a "Descargar" button, a "Compartir" button, and an informational tip paragraph.
- "Compartir" calls `navigator.canShare({ files: [flyerFile] })` for real feature detection; if false, falls back to triggering a download instead.
- Informational tip text: "Tip: en Instagram Web debés descargar la imagen para subirla a tu feed."
- Add prop type `GenerateFlyerDialogProps` (receives `event: SaleEventWithProducts`, `subdomain: string`, `open: boolean`, `onOpenChange`) to `features/sale-events/types/sale-event.types.ts`.
- Use `react-hook-form` with a yup schema (`generateFlyerSchema`) for the tagline input; max length 50.

**API Route — POST /api/events/[id]/flyer**
- Create `app/api/events/[id]/flyer/route.ts` following the existing Next.js App Router API route pattern.
- Handler validates: authenticated merchant (via `requireAuth`), merchant owns the event (query via `getSaleEventByIdData` guarded with `storeId`), event status is RUNNING/SCHEDULED/PAUSED.
- Accepts JSON body `{ tagline?: string }`; validates tagline length server-side (max 50 chars).
- Returns PNG binary with `Content-Type: image/png` and `Content-Disposition: attachment; filename="flyer-{eventId}.png"`.
- Returns 400 for invalid state (EXPIRED/ARCHIVED), 401 for unauthenticated, 403 for unauthorized store, 404 if event not found.
- No caching headers — generated fresh on every request.
- Rate limit: use an in-memory Map keyed by `userId` to allow max 10 requests per minute per user; respond with 429 on excess. (No shared rate-limit utility exists in the codebase; implement a module-level Map in the route file for V1.)

**Flyer Generation Service**
- Create `features/sale-events/services/generate-flyer.service.ts`.
- Accepts the event with full relations, the store (name, subdomain, logoUrl, StoreTheme), and the tagline string.
- Loads font buffers server-side from `public/fonts/` (the project's existing woff/ttf files); passes them to Satori explicitly — system fonts are not available in Satori.
- If `store.logoUrl` is a Supabase Storage public URL, fetch it as an `ArrayBuffer` on the server before passing to Satori (pass as base64 data URI inside the JSX `<img src>` or as an `img` element with a fetched buffer). If `logoUrl` is null/empty, render a fallback: a colored square with the store name's first letter.
- Uses `satori` (`@vercel/og` or the standalone `satori` package) to render a JSX layout to SVG, then `@resvg/resvg-js` to convert SVG to PNG at 1080×1080px.
- The layout JSX (for Satori, using only flexbox/absolute positioning since Satori does not support CSS grid): top area with logo + store name; center with event name (truncated to 40 chars + ellipsis); large discount display; date range; product scope line; tagline; store URL at the bottom. Apply a semi-transparent dark overlay or gradient under text elements for legibility.
- Discount display: for `PERCENTAGE` show `"X% OFF"`, for `FIXED_PRICE` show `"$ X OFF"`, for `COMBO_PRICE` show the bundle price.
- Product scope line logic: `ALL_STORE` → no extra line; `SPECIFIC_PRODUCTS` with ≤ 3 products → join names with `" + "`; `SPECIFIC_PRODUCTS` with > 3 → `"En productos seleccionados"`; `BUNDLE` → bundle name (truncated to 40 chars + ellipsis).
- Store URL format: `{subdomain}.lanzate.com`.

**Data Layer — Flyer Event Query**
- Create `features/sale-events/data/get-sale-event-for-flyer.data.ts`.
- Like `getSaleEventByIdData` but also joins the store (select: `id`, `name`, `subdomain`, `logoUrl`) and the active `StoreTheme` (select: `primaryColor`, `backgroundColor`, `textColor`, `borderRadius`, `fontFamily`).
- Accepts `eventId` and `storeId`; returns null if not found or store mismatch.

**Schema — Tagline Validation**
- Create `features/sale-events/schemas/generate-flyer.schema.ts`.
- Export `generateFlyerSchema` (yup object): `tagline` — optional string, max 50 characters, trim whitespace.
- Export inferred type `GenerateFlyerInput`.
- Add to `features/sale-events/schemas/index.ts` barrel.

**Constants & Messages**
- Add flyer-related error/success messages to `features/sale-events/constants/messages.ts`: `FLYER_GENERATION_FAILED`, `FLYER_UNAUTHORIZED`, `FLYER_INVALID_STATE`.
- Add i18n keys under `store.saleEvents.flyer.*` in `es.json` for dialog title, buttons, tip text, and tagline label.

## Visual Design

No visual assets were provided. The flyer layout should use the store's `StoreTheme` colors (`primaryColor` as the main accent, `backgroundColor` as the card background, `textColor` for body text). The overall structure should be clean and legible for social media at 1080×1080px.

## Existing Code to Leverage

**`features/sale-events/components/sale-event-row-actions.tsx`**
- Exactly replicate the `editOpen` + `setEditOpen` + `<EditSaleEventDialog>` pattern to add `flyerOpen` + `setFlyerOpen` + `<GenerateFlyerDialog>`.
- The conditional visibility of the new item mirrors the existing `!isArchived` guard; use `displayStatus === 'RUNNING' || displayStatus === 'SCHEDULED' || displayStatus === 'PAUSED'` as the condition.

**`features/sale-events/components/edit-sale-event-dialog.tsx`**
- Reuse the `<Dialog ... responsive="drawer-mobile">` with `<DialogContent size="md">` wrapper pattern for `GenerateFlyerDialog`.
- Import Dialog primitives from `@/features/global/components/dialog/dialog` (not directly from shadcn).

**`features/sale-events/data/get-sale-event-by-id.data.ts`**
- Use as the template for `get-sale-event-for-flyer.data.ts`, extending the Prisma include to add `store: { select: { id, name, subdomain, logoUrl, storeThemes: { where: { isActive: true }, take: 1 } } }`.

**`features/sale-events/actions/pause-sale-event.action.ts`**
- The API route's auth/ownership check mirrors this action: `requireAuth()` → `getStoreAccessContextData(subdomain, dbUser.id)` → `accessContext.isOwner` check. Adapt the same pattern for the API route handler.

**`app/api/oauth-photo/route.ts`**
- Use as the reference for binary response API routes: `new NextResponse(buffer, { headers: { 'Content-Type': 'image/png' } })`.

## Out of Scope

- Story / vertical format (9:16).
- Multiple visual themes or aesthetic templates beyond using the store's `StoreTheme`.
- Animation output (GIF or video).
- Scheduled social media posting.
- OAuth / auto-posting integrations with Meta, Instagram, or TikTok.
- Caching or CDN delivery of generated flyer images.
- Analytics events on generate/share (nice-to-have, non-blocking for V1).
- Flyer generation for events in EXPIRED or ARCHIVED state.
- A dedicated event detail page at a new URL route (the detail sheet is a Dialog/Sheet, not a separate page).
