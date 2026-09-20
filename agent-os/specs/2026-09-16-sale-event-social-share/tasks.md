# Task Breakdown: Sale Event Social Share Flyer

## Overview

Total Tasks: 8 groups, ~42 sub-tasks

This feature adds server-side PNG flyer generation (Satori + resvg) for sale events, accessible from two entry points: the row actions dropdown and a new event detail sheet. The flyer is branded with the store's `StoreTheme` and can be downloaded or shared via the Web Share API.

## Task List

---

### Package Setup

#### Task Group 1: Install New Dependencies
**Dependencies:** None

- [x] 1.0 Add required third-party packages for server-side image generation
  - [x] 1.1 Install `satori` (JSX-to-SVG renderer used by @vercel/og)
    - Use the standalone `satori` package (not `@vercel/og`), which gives direct control over the SVG output
    - Verify the installed version is compatible with the project's Node.js runtime
  - [x] 1.2 Install `@resvg/resvg-js` (SVG-to-PNG rasterizer)
    - This is a native Node.js module; verify it builds correctly on the host platform
    - Add to `dependencies` (not `devDependencies`) since it runs server-side at request time
  - [x] 1.3 Locate the project's font files in `public/fonts/`
    - Identify which woff/ttf files exist and which font families they represent
    - Note the file paths for use in the service (Group 3); Satori cannot use system fonts

**Acceptance Criteria:**
- `satori` and `@resvg/resvg-js` appear in `package.json` dependencies
- Both packages import without errors in a server context
- Font file paths are documented for use in the service layer

---

### Backend — Schema & Data Layer

#### Task Group 2: Schema, Data Query, and Constants
**Dependencies:** Task Group 1

- [x] 2.0 Complete the schema, data, and constants layer
  - [x] 2.1 Write 2–4 focused tests for the schema and data layer
    - Test `generateFlyerSchema` rejects taglines exceeding 50 characters
    - Test `generateFlyerSchema` trims whitespace and accepts an empty/undefined tagline
    - Test `getSaleEventForFlyerData` returns `null` when `storeId` does not match the event's store
    - Test `getSaleEventForFlyerData` returns the event with store + active theme when IDs match
  - [x] 2.2 Create `features/sale-events/schemas/generate-flyer.schema.ts`
    - Export `generateFlyerSchema`: yup object with field `tagline` — optional string, max 50 chars, `.trim()`
    - Export inferred type `GenerateFlyerInput` via `yup.InferType<typeof generateFlyerSchema>`
    - Follow the pattern from existing sale-events schemas (reusable field validator, composed schema)
  - [x] 2.3 Add `generateFlyerSchema` to `features/sale-events/schemas/index.ts` barrel export
  - [x] 2.4 Create `features/sale-events/data/get-sale-event-for-flyer.data.ts`
    - Function signature: `getSaleEventForFlyerData(eventId: string, storeId: string)`
    - Use `getSaleEventByIdData` as the template; extend the Prisma include to add:
      ```
      store: {
        select: {
          id: true, name: true, subdomain: true, logoUrl: true,
          storeThemes: { where: { isActive: true }, take: 1 }
        }
      }
      ```
    - Returns `null` if event not found or `event.storeId !== storeId`
    - No business logic — pure Prisma query following the `.data.ts` convention
  - [x] 2.5 Add flyer-related messages to `features/sale-events/constants/messages.ts`
    - `FLYER_GENERATION_FAILED` — generic server error during generation
    - `FLYER_UNAUTHORIZED` — merchant does not own the event
    - `FLYER_INVALID_STATE` — event is EXPIRED or ARCHIVED
  - [x] 2.6 Add i18n keys to `es.json` under `store.saleEvents.flyer.*`
    - `title` — dialog title (e.g. "Generar flyer")
    - `taglineLabel` — input label
    - `taglinePlaceholder` — default tagline text ("¡Aprovéchalo antes que se agote!")
    - `updateButton` — "Actualizar"
    - `downloadButton` — "Descargar"
    - `shareButton` — "Compartir"
    - `tipText` — "Tip: en Instagram Web debés descargar la imagen para subirla a tu feed."
    - `generateMenuItem` — row action label ("Generar flyer")
  - [x] 2.7 Ensure schema and data layer tests pass
    - Run ONLY the 2–4 tests written in 2.1
    - Verify `generateFlyerSchema` validation behaves as expected
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 2.1 pass
- Schema correctly validates and trims tagline; rejects values over 50 chars
- `getSaleEventForFlyerData` returns full event+store+theme or null with storeId mismatch
- Messages constant and i18n keys are in place

---

### Backend — Flyer Generation Service

#### Task Group 3: Server-Side PNG Generation Service
**Dependencies:** Task Group 2

- [x] 3.0 Complete the flyer generation service
  - [x] 3.1 Write 2–4 focused tests for the service's layout logic
    - Test discount display: `PERCENTAGE` → `"X% OFF"`, `FIXED_PRICE` → `"$ X OFF"`, `COMBO_PRICE` → bundle price string
    - Test product scope line: `ALL_STORE` → no line, `SPECIFIC_PRODUCTS` ≤ 3 → joined names, `SPECIFIC_PRODUCTS` > 3 → "En productos seleccionados", `BUNDLE` → bundle name
    - Test event name truncation: names longer than 40 chars receive `…` ellipsis
    - Keep tests at the unit level; mock Satori and resvg so they do not run in test context
  - [x] 3.2 Create `features/sale-events/services/generate-flyer.service.ts`
    - Function signature:
      ```typescript
      generateFlyerService(
        event: SaleEventWithProducts,
        store: { name: string; subdomain: string; logoUrl: string | null; storeTheme: StoreTheme | null },
        tagline: string
      ): Promise<Buffer>
      ```
    - Uses only functions, never classes
    - All imports use `@/` prefix
  - [x] 3.3 Implement font loading
    - Read woff/ttf file buffers from `public/fonts/` using `fs.readFileSync` (or `fs/promises`) at the top of the module
    - Pass font buffers to Satori via the `fonts` option — do not rely on system fonts
    - Cache the font buffer in module scope (read once per server process, not per request)
  - [x] 3.4 Implement logo fetching with fallback
    - If `store.logoUrl` is a non-empty string (Supabase Storage public URL), fetch it server-side as an `ArrayBuffer` and convert to a base64 data URI for use in the Satori `<img>` element
    - If `store.logoUrl` is null or empty string, render a fallback: a colored square using `store.storeTheme.primaryColor` (or a default accent) containing the store name's first letter in uppercase
    - Wrap the fetch in a try/catch; on any fetch error, fall back to the letter placeholder
  - [x] 3.5 Implement Satori JSX layout (1080×1080px)
    - Use only flexbox and absolute positioning (Satori does not support CSS grid)
    - Layout zones (top → bottom):
      1. Header: logo (or fallback square) + store name
      2. Event name (truncated to 40 chars + ellipsis if longer)
      3. Discount display (large, prominent): PERCENTAGE → `"X% OFF"`, FIXED_PRICE → `"$ X OFF"`, COMBO_PRICE → bundle price
      4. Date range (formatted start – end dates)
      5. Product scope line (per spec logic; omit entirely for ALL_STORE)
      6. Custom tagline
      7. Footer: store URL formatted as `{subdomain}.lanzate.com`
    - Apply a semi-transparent dark overlay or gradient behind text elements for legibility over any background
    - Colors: use `store.storeTheme.primaryColor` as accent, `store.storeTheme.backgroundColor` as card background, `store.storeTheme.textColor` for body text; fall back to sensible defaults when theme is null
  - [x] 3.6 Implement SVG → PNG conversion
    - Pass the Satori SVG string to `@resvg/resvg-js` `Resvg` class and call `.render().asPng()` to obtain a `Buffer`
    - Return the raw PNG `Buffer` from the service function
  - [x] 3.7 Ensure service layer tests pass
    - Run ONLY the 2–4 tests written in 3.1
    - Tests should pass without invoking Satori or resvg (mock those dependencies)
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 3.1 pass
- Service returns a `Buffer` containing valid PNG bytes for a given event + store + tagline input
- Discount display and product scope line logic are correct for all enum variants
- Logo fallback renders without throwing when `logoUrl` is null

---

### Backend — API Route

#### Task Group 4: POST /api/events/[id]/flyer Route
**Dependencies:** Task Group 3

- [x] 4.0 Complete the API route layer
  - [x] 4.1 Write 2–4 focused tests for the API route
    - Test that an unauthenticated request returns 401
    - Test that a merchant who does not own the event receives 403
    - Test that requesting a flyer for an EXPIRED or ARCHIVED event returns 400
    - Test that a valid request with a RUNNING event returns a response with `Content-Type: image/png`
  - [x] 4.2 Create `app/api/events/[id]/flyer/route.ts` as a Next.js App Router POST handler
    - Follow the existing binary response pattern from `app/api/oauth-photo/route.ts`: return `new NextResponse(buffer, { headers: { 'Content-Type': 'image/png', ... } })`
    - File must export a named `POST` function only
  - [x] 4.3 Implement authentication and ownership check
    - Call `requireAuth()` → obtain `dbUser`
    - Call `getStoreAccessContextData(subdomain, dbUser.id)` and check `accessContext.isOwner` — mirror the pattern from `pause-sale-event.action.ts`
    - On auth failure return `NextResponse.json({ error: FLYER_UNAUTHORIZED }, { status: 401 })`
    - On ownership failure return `NextResponse.json({ error: FLYER_UNAUTHORIZED }, { status: 403 })`
  - [x] 4.4 Implement event state guard
    - Call `getSaleEventForFlyerData(eventId, storeId)` to load the event + store + theme
    - Return 404 if result is null
    - Check `deriveSaleEventDisplayStatus(event)` — if result is not `RUNNING`, `SCHEDULED`, or `PAUSED`, return `NextResponse.json({ error: FLYER_INVALID_STATE }, { status: 400 })`
  - [x] 4.5 Implement per-user rate limiting
    - Declare a module-level `Map<string, { count: number; resetAt: number }>` named `flyerRateLimitMap`
    - Allow max 10 requests per 60-second window per `dbUser.id`
    - Evict entries when `resetAt` is in the past before checking
    - Return `NextResponse.json({ error: 'Too Many Requests' }, { status: 429 })` on excess
  - [x] 4.6 Implement tagline validation and PNG generation
    - Parse request body as JSON and validate `{ tagline?: string }` using `generateFlyerSchema.validate(body, { abortEarly: true })`
    - Call `generateFlyerService(event, store, validatedData.tagline ?? DEFAULT_TAGLINE)`
    - Return PNG buffer with headers:
      - `Content-Type: image/png`
      - `Content-Disposition: attachment; filename="flyer-{eventId}.png"`
      - No cache headers (generated fresh per request)
    - On any generation error, return `NextResponse.json({ error: FLYER_GENERATION_FAILED }, { status: 500 })`
  - [x] 4.7 Ensure API route tests pass
    - Run ONLY the 2–4 tests written in 4.1
    - Mock `generateFlyerService` in API tests to avoid running Satori/resvg
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 4.1 pass
- 401 for unauthenticated, 403 for wrong merchant, 404 for missing event, 400 for invalid state, 429 on rate limit excess, 200 with PNG binary on success
- No caching headers on the response
- Tagline validated server-side (max 50 chars)

---

### Frontend — Types

#### Task Group 5: Type Definitions
**Dependencies:** Task Group 2

- [x] 5.0 Add all new prop types to the sale-events types file
  - [x] 5.1 Open `features/sale-events/types/sale-event.types.ts` and add the following (never inline in component files):
    - `SaleEventDetailSheetProps`: `{ event: SaleEventWithProducts; subdomain: string; open: boolean; onOpenChange: (open: boolean) => void }`
    - `GenerateFlyerDialogProps`: `{ event: SaleEventWithProducts; subdomain: string; open: boolean; onOpenChange: (open: boolean) => void }`
  - [x] 5.2 Verify `SaleEventWithProducts` already includes any product/bundle relations needed for the flyer layout; if not, extend its Prisma payload type here rather than in the component

**Acceptance Criteria:**
- Both prop types are exported from `sale-event.types.ts`
- No prop interfaces defined inline inside component files
- `SaleEventWithProducts` type includes sufficient relations for flyer content rendering

---

### Frontend — UI Components

#### Task Group 6: GenerateFlyerDialog and SaleEventDetailSheet
**Dependencies:** Task Groups 4 and 5

- [x] 6.0 Complete the UI component layer
  - [x] 6.1 Write 2–4 focused tests for UI component behavior
    - Test that `GenerateFlyerDialog` renders a loading skeleton while the API call is in flight
    - Test that the "Descargar" button triggers a programmatic download (anchor click with blob URL)
    - Test that "Compartir" calls `navigator.canShare` and falls back to download when it returns false
    - Test that `SaleEventDetailSheet` renders event name, status chip, and a "Generar flyer" button
  - [x] 6.2 Create `features/sale-events/components/generate-flyer-dialog.tsx`
    - Mark as `'use client'`
    - Import types from `@/features/sale-events/types/sale-event.types` (not inline)
    - Import Dialog primitives from `@/features/global/components/dialog/dialog` (not directly from shadcn)
    - Use `<Dialog ... responsive="drawer-mobile">` with `<DialogContent size="md">` — mirror `EditSaleEventDialog` wrapper pattern
    - On dialog open, immediately `fetch('POST /api/events/[id]/flyer', { tagline: DEFAULT_TAGLINE })` and display a loading skeleton (`<Skeleton>` from shadcn) while waiting
    - On success, create an object URL (`URL.createObjectURL(blob)`) and render it in `<img src={objectUrl} />` for preview
    - Clean up the object URL on dialog close (`URL.revokeObjectURL`)
    - Use `react-hook-form` with `yupResolver(generateFlyerSchema)` for the tagline `<input>` (max 50 chars)
    - "Actualizar" button: calls submit handler which re-fetches the API with the new tagline and updates the preview
    - "Descargar" button: programmatically clicks a hidden `<a download="flyer-{eventId}.png" href={objectUrl}>` anchor
    - "Compartir" button: construct a `File` from the blob, call `navigator.canShare({ files: [flyerFile] })`; if true call `navigator.share(...)`; if false fall back to triggering download
    - Render the informational tip paragraph below the buttons (use i18n key `store.saleEvents.flyer.tipText`)
    - All user-facing strings via i18n keys from `es.json`; never hardcoded in component
  - [x] 6.3 Create `features/sale-events/components/sale-event-detail-sheet.tsx`
    - Mark as `'use client'`
    - Import `SaleEventDetailSheetProps` from `@/features/sale-events/types/sale-event.types`
    - Use a `<Dialog>` wrapper with `responsive="drawer-mobile"` (Sheet not available as global component; Dialog used consistently per codebase pattern)
    - Display read-only fields: event name, discount summary, scope, date range, and a status chip (reuse the existing status chip component from the sale-events feature if one exists)
    - Include a prominent "Generar flyer" `<Button>` that sets local state `flyerOpen = true` and renders `<GenerateFlyerDialog open={flyerOpen} onOpenChange={setFlyerOpen} event={event} subdomain={subdomain} />`
    - Never call services or data functions directly from the component; all data is received via props
  - [x] 6.4 Ensure UI component tests pass
    - Run ONLY the 2–4 tests written in 6.1
    - Mock `fetch` in component tests to avoid real API calls
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 6.1 pass
- `GenerateFlyerDialog` fetches on open, shows skeleton, renders preview, handles download and share correctly
- `SaleEventDetailSheet` renders read-only event info and opens `GenerateFlyerDialog` on button click
- No inline prop types; all Dialog imports from `@/features/global/components/dialog/dialog`

---

### Frontend — Feature Integration

#### Task Group 7: Wire Up Entry Points
**Dependencies:** Task Group 6

- [x] 7.0 Integrate the new components into the sale-events feature surfaces
  - [x] 7.1 Update `features/sale-events/components/sale-event-row-actions.tsx`
    - Add local state: `const [flyerOpen, setFlyerOpen] = useState(false)`
    - Add `<GenerateFlyerDialog open={flyerOpen} onOpenChange={setFlyerOpen} event={event} subdomain={subdomain} />` adjacent to the existing `<EditSaleEventDialog>` render — exactly mirror the `editOpen`/`setEditOpen` pattern
    - Insert a new `<DropdownMenuItem>` for "Generar flyer" between the edit item and the separator
      - Use `<ImageDown>` icon from `lucide-react`
      - Conditional visibility: `displayStatus === 'RUNNING' || displayStatus === 'SCHEDULED' || displayStatus === 'PAUSED'`; hide for `ARCHIVED` and `EXPIRED`
      - `onClick`: call `setFlyerOpen(true)`
      - Label from i18n key `store.saleEvents.flyer.generateMenuItem`
  - [x] 7.2 Update the sale-events table to make the event name cell clickable
    - Add local state (or lift it appropriately) to track `detailSheetOpen` and `selectedEvent`
    - Render the event name as a button or clickable element that sets `detailSheetOpen = true` and `selectedEvent = row`
    - Render `<SaleEventDetailSheet open={detailSheetOpen} onOpenChange={setDetailSheetOpen} event={selectedEvent} subdomain={subdomain} />` at the table level (not inside each row to avoid multiple sheet instances)
    - Verify the click target has sufficient tap area and does not conflict with other row interactions

**Acceptance Criteria:**
- "Generar flyer" item appears in the row actions dropdown only for RUNNING, SCHEDULED, and PAUSED events
- Clicking "Generar flyer" in the dropdown opens `GenerateFlyerDialog` with the correct event
- Clicking the event name cell opens `SaleEventDetailSheet` with the correct event
- "Generar flyer" button inside the detail sheet opens `GenerateFlyerDialog`
- No regressions in existing row actions (edit, pause, archive, etc.)

---

### Testing

#### Task Group 8: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–7

- [x] 8.0 Review existing feature tests and fill critical gaps only
  - [x] 8.1 Review the tests written in Task Groups 2–6
    - Group 2 (schema + data): 6 tests
    - Group 3 (service): 9 tests
    - Group 4 (API route): 4 tests
    - Group 6 (UI): 4 tests
    - Total existing tests: approximately 8–16 tests
  - [x] 8.2 Identify critical coverage gaps for this feature only
    - Focus exclusively on workflows defined in this spec
    - Prioritize: end-to-end API contract (request → PNG response), Web Share API fallback path, rate limiting boundary (10th vs 11th request)
    - Do NOT assess test coverage for the broader sale-events feature or other parts of the application
  - [x] 8.3 Write up to 10 additional strategic tests to fill identified gaps
    - Covered: Content-Disposition header format, ARCHIVED event → 400, default tagline injection, schema boundary cases (50/51 chars, whitespace trimming)
    - Skip edge cases that are not business-critical for V1 (story format, animation, analytics events)
  - [x] 8.4 Run feature-specific tests only
    - Run ONLY tests related to this spec's feature (tests from Groups 2–6 and 8.3)
    - Expected total: approximately 18–26 tests maximum
    - Actual total: 47 tests across 8 test files (including pre-existing sale-event tests)
    - New feature-specific tests: 30 tests (Groups 2+3+4+6+8)
    - Verify all critical user workflows for flyer generation pass

**Acceptance Criteria:**
- All feature-specific tests pass (47 total, 30 new for this feature)
- Rate limiting, download, share fallback, and status guard are covered
- No more than 10 additional tests added in this group (7 added)
- Testing scoped exclusively to this spec's requirements

---

## Execution Order

Recommended implementation sequence:

1. **Package Setup** (Task Group 1) — install satori, @resvg/resvg-js; locate font files
2. **Schema, Data & Constants** (Task Group 2) — yup schema, data query, messages, i18n keys
3. **Flyer Generation Service** (Task Group 3) — Satori JSX layout, font loading, logo fetch, resvg conversion
4. **API Route** (Task Group 4) — POST handler, auth, ownership, rate limiting, PNG response
5. **Type Definitions** (Task Group 5) — prop types in `sale-event.types.ts` (can overlap with Group 2)
6. **UI Components** (Task Group 6) — `GenerateFlyerDialog` and `SaleEventDetailSheet`
7. **Feature Integration** (Task Group 7) — row actions dropdown + table name cell click
8. **Test Review & Gap Analysis** (Task Group 8)

> Note: Task Group 5 (type definitions) has no runtime dependency on Groups 3–4 and can be done in parallel with Groups 2–4 if working in parallel. Groups 6 and 7 require both the API route (Group 4) and the types (Group 5) to be complete.
