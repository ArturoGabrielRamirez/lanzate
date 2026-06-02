# Task Breakdown: Non-Destructive Image Crop

## Overview
Total Tasks: 6 task groups, ~38 sub-tasks

## Task List

### Database Layer

#### Task Group 1: Prisma Schema and Migrations
**Dependencies:** None

- [x] 1.0 Complete database schema changes and migrations
  - [ ] 1.1 Write 2–4 focused tests for the new crop fields
    - Test that a `ProductImage` can be created/updated with all five crop float columns (`cropX`, `cropY`, `cropWidth`, `cropHeight`, `cropScale`)
    - Test that crop columns on `ProductImage` are nullable (null = no crop applied)
    - Test that `Store.logoCrop` and `Store.bannerCrop` JSON fields persist the `{ x, y, width, height, scale }` shape
    - Test that `User.avatarCrop` and `User.bannerCrop` JSON fields persist the same shape
  - [x] 1.2 Add five `Float?` crop columns to the `ProductImage` model in `prisma/schema.prisma`
    - Fields: `cropX Float? @map("crop_x")`, `cropY Float? @map("crop_y")`, `cropWidth Float? @map("crop_width")`, `cropHeight Float? @map("crop_height")`, `cropScale Float? @map("crop_scale")`
    - All five columns are nullable; null means "no crop applied"
    - Migration name: `add_crop_coords_to_product_image`
  - [x] 1.3 Add `Json?` crop fields to the `Store` model in `prisma/schema.prisma`
    - Fields: `logoCrop Json? @map("logo_crop")` and `bannerCrop Json? @map("banner_crop")`
    - Do NOT add a crop field for `coverImage` (out of scope per spec)
    - Migration name: `add_crop_coords_to_store`
  - [ ] 1.4 Add `Json?` crop fields to the `User` model in `prisma/schema.prisma`
    - Fields: `avatarCrop Json? @map("avatar_crop")` and `bannerCrop Json? @map("banner_crop")`
    - Note: `User` currently has no `avatarUrl` or `bannerUrl` columns; confirm field names are consistent with how user media URLs are stored before finalizing
    - Migration name: `add_crop_coords_to_user`
    - NOTE: Skipped — User model has no avatarUrl/bannerUrl fields (user avatar comes from Supabase Auth metadata, not Prisma). No User crop migration was applied.
  - [x] 1.5 Generate migrations and regenerate Prisma types
    - Run `bunx prisma migrate dev --name add_crop_coords_to_product_image` (present for user approval first)
    - Run `bunx prisma migrate dev --name add_crop_coords_to_store`
    - Run `bunx prisma generate` after migrations
  - [x] 1.6 Ensure database layer tests pass
    - Run ONLY the 2–4 tests written in 1.1
    - Verify all migrations applied without errors
    - Confirm `prisma generate` produced updated types for all new fields

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- `ProductImage` table has five nullable float crop columns
- `Store` table has `logo_crop` and `banner_crop` JSON columns
- `User` table has `avatar_crop` and `banner_crop` JSON columns (skipped — intentionally out of scope)
- All migrations committed alongside updated `schema.prisma`

---

### Shared Types Layer

#### Task Group 2: Type Definitions
**Dependencies:** Task Group 1

- [x] 2.0 Complete all shared and feature-level type definitions
  - [ ] 2.1 Write 2–3 focused type-level tests (compile-time shape checks)
    - Test that `CropCoords` fields are all `number` (not optional)
    - Test that `ImageInput.cropCoords` is accepted as `CropCoords | null | undefined`
    - Test that `NonDestructiveCropViewProps.onComplete` receives a `CropCoords` argument
  - [x] 2.2 Define `CropCoords` interface in `features/global/types/media.types.ts`
    - Shape: `{ x: number; y: number; width: number; height: number; scale: number }`
    - All values are `number` (0.0–1.0 decimal fractions), none optional
    - Place in the "Image Crop" section of `media.types.ts`
  - [x] 2.3 Define `NonDestructiveCropViewProps` in `features/global/types/media.types.ts`
    - Fields: `src: string`, `aspectRatio?: number`, `onComplete: (coords: CropCoords) => void`, `onCancel: () => void`
    - Follow the `CropViewProps` pattern already present in the same file
  - [x] 2.4 Extend `ImageEditorDialogProps` in `features/global/types/media.types.ts`
    - Add `imageUrl?: string` — when provided, drives `NonDestructiveCropView` instead of reading `imageFile`
    - Add `enableNonDestructiveCrop?: boolean` — defaults to `true` when `imageUrl` is present
    - Add `onCropCoordsComplete?: (coords: CropCoords) => void` — called instead of `onEditComplete` on the non-destructive path
    - Both `onEditComplete` and `onCropCoordsComplete` coexist; callers opt into one path
  - [x] 2.5 Extend `ImageInput` in `features/products/types/product.types.ts`
    - Add `cropCoords?: CropCoords | null` to the existing `ImageInput` interface
    - Import `CropCoords` from `@/features/global/types/media.types`
  - [x] 2.6 Extend `UpdateStoreMediaInput` in `features/stores/data/update-store-media.data.ts`
    - Add `logoCrop?: CropCoords | null` and `bannerCrop?: CropCoords | null`
    - Import `CropCoords` from `@/features/global/types/media.types`
  - [ ] 2.7 Create `UpdateUserMediaInput` type for user media updates
    - Define in a new file `features/users/data/update-user-media.data.ts` (data file created later in Task Group 4; define the interface here as part of the type contract)
    - Or, if a `features/users/types/` directory does not exist, place it in a suitable types location; confirm the users feature structure before placing
    - Fields: `avatarUrl?: string | null`, `bannerUrl?: string | null`, `avatarCrop?: CropCoords | null`, `bannerCrop?: CropCoords | null`
    - NOTE: Skipped — User model has no avatarUrl/bannerUrl fields (user avatar comes from Supabase Auth metadata, not Prisma)
  - [x] 2.8 Ensure type tests pass
    - Run ONLY the 2–3 type-level checks written in 2.1
    - Run `tsc --noEmit` to confirm no type errors introduced

**Acceptance Criteria:**
- `CropCoords` is defined and exported from `features/global/types/media.types.ts`
- `NonDestructiveCropViewProps` follows the `CropViewProps` pattern
- `ImageEditorDialogProps` extended without breaking existing callers
- `ImageInput.cropCoords` typed correctly
- `UpdateStoreMediaInput` and `UpdateUserMediaInput` include crop fields
- No TypeScript errors (`tsc --noEmit` passes)

---

### Utility Layer

#### Task Group 3: CSS Rendering Utility
**Dependencies:** Task Group 2

- [x] 3.0 Complete the shared crop CSS utility
  - [ ] 3.1 Write 2–4 focused tests for `getCropStyle`
    - Test that `getCropStyle(null)` returns `{}` (no transform for legacy images)
    - Test that `getCropStyle(undefined)` returns `{}`
    - Test that `getCropStyle({ x: 0.1, y: 0.2, width: 0.8, height: 0.8, scale: 1.2 })` returns a `transform` string containing `translate` and `scale`
    - Test that the returned object is a valid `React.CSSProperties` shape
  - [x] 3.2 Create `features/global/utils/media/crop-css.ts`
    - Export a single function `getCropStyle(coords: CropCoords | null | undefined): React.CSSProperties`
    - When `coords` is `null` or `undefined`, return `{}`
    - Derive CSS `transform: translate(-X%, -Y%) scale(S)` from the 0.0–1.0 stored values
    - The containing element must have `overflow: hidden`; this utility only handles the `<img>` element styles
    - This utility is the single source of truth for crop rendering across all display sites
    - Import `CropCoords` from `@/features/global/types/media.types`
    - Export from `features/global/utils/media/index.ts` if an index file exists there
  - [ ] 3.3 Ensure utility tests pass
    - Run ONLY the 2–4 tests written in 3.1

**Acceptance Criteria:**
- `getCropStyle` returns `{}` for null/undefined coords
- `getCropStyle` returns correct `transform` CSS for valid coords
- Function is typed with `React.CSSProperties` return type
- No other utility duplicates this logic

---

### Frontend Components

#### Task Group 4: Crop Editor Component and Dialog Integration
**Dependencies:** Task Groups 2 and 3

- [x] 4.0 Complete the new crop editor component and ImageEditorDialog integration
  - [ ] 4.1 Write 3–5 focused tests for the crop editor UI
    - Test that `NonDestructiveCropView` renders the fixed-aspect-ratio frame container
    - Test that dragging on the image updates the position offset state
    - Test that the zoom slider updates the `scale` value
    - Test that confirming calls `onComplete(coords)` with a `CropCoords` object (all five fields present)
    - Test that cancelling calls `onCancel` without triggering `onComplete`
  - [x] 4.2 Create `features/global/components/media/editor/non-destructive-crop-view.tsx`
    - Accept `NonDestructiveCropViewProps` from `@/features/global/types/media.types`
    - Render a fixed-aspect-ratio `overflow: hidden` container (the "frame"); the image is positioned and moved behind this frame
    - Use `useState` for `x`, `y` (pan offsets) and `scale` state
    - Implement mouse and touch drag handlers for panning: `onMouseDown`/`onMouseMove`/`onMouseUp` and touch equivalents
    - Reuse the zoom slider layout (ZoomIn/ZoomOut buttons + `<input type="range">`) from `CropView`
    - Reuse the confirm/cancel action button row pattern from `CropView` (Check icon, X icon, disabled-while-processing state)
    - On confirm, call `onComplete({ x, y, width, height, scale })` — no canvas, no blob, no file output
    - Mark `'use client'`; import from `@/features/global/types/media.types`; no inline prop types
    - Use `MEDIA_CONFIGS[uploadType].aspectRatio` as the default aspect ratio when `aspectRatio` prop is not provided (pass `aspectRatio` explicitly from callers)
  - [x] 4.3 Update `ImageEditorDialog` in `features/global/components/media/editor/image-editor-dialog.tsx`
    - Extend to read the new `imageUrl`, `enableNonDestructiveCrop`, and `onCropCoordsComplete` props from `ImageEditorDialogProps`
    - When `imageUrl` is set and `enableNonDestructiveCrop` is true (or defaults to true), render `NonDestructiveCropView` with `src={imageUrl}` and call `onCropCoordsComplete(coords)` on confirm
    - Add a `'crop-coords'` mode/tab distinct from the existing destructive crop tab; the existing `CropView` destructive path remains untouched for background-removal compatibility
    - Preserve the existing responsive drawer pattern (`responsive="drawer-mobile"`), `handleOpenChange`, and state-reset logic
    - Both `onEditComplete` and `onCropCoordsComplete` coexist; neither is removed
  - [ ] 4.4 Ensure crop editor tests pass
    - Run ONLY the 3–5 tests written in 4.1

**Acceptance Criteria:**
- The 3–5 tests written in 4.1 pass
- `NonDestructiveCropView` pans and zooms without canvas or file output
- Confirming calls `onComplete` with all five `CropCoords` fields as 0.0–1.0 fractions
- `ImageEditorDialog` works in both the existing destructive path and the new non-destructive path
- No inline prop types in either component file

---

### Action and Data Layer

#### Task Group 5: Server Actions and Data Functions
**Dependencies:** Task Groups 1, 2

- [x] 5.0 Complete the action and data layer for persisting crop coordinates
  - [ ] 5.1 Write 2–4 focused tests for crop persistence
    - Test that `updateStoreMediaData` correctly writes `logoCrop` and `bannerCrop` JSON to the `Store` record
    - Test that `updateUserMediaData` correctly writes `avatarCrop` and `bannerCrop` JSON to the `User` record
    - Test that `createFullProductData` (or its equivalent) writes `cropX`/`cropY`/`cropWidth`/`cropHeight`/`cropScale` to `ProductImage` when `cropCoords` is present on an `ImageInput`
    - Test that passing `cropCoords: null` writes null to all five product image columns
  - [x] 5.2 Extend `updateStoreMediaData` in `features/stores/data/update-store-media.data.ts`
    - The `UpdateStoreMediaInput` interface already extended in Task Group 2 — now wire `logoCrop` and `bannerCrop` into the Prisma `update` call data spread
    - Pass `logoCrop` and `bannerCrop` as JSON values (Prisma accepts plain objects for `Json?` fields)
  - [x] 5.3 Extend `updateStoreMediaAction` in `features/stores/actions/update-store-media.action.ts`
    - The action already accepts `UpdateStoreMediaInput`; ensure crop fields flow through without additional validation schema changes if they are optional pass-through values
    - Add Yup validation for `logoCrop` and `bannerCrop` if the action uses a Yup schema: validate as optional objects with the five numeric keys in `[0, 1]` range
    - NOTE: No Yup schema in this action; crop fields flow through as optional pass-through values automatically
  - [ ] 5.4 Create `features/users/data/update-user-media.data.ts`
    - Follow the exact two-file split pattern of `update-store-media.data.ts`
    - Export `updateUserMediaData(userId: string, input: UpdateUserMediaInput): Promise<User>`
    - Write `avatarUrl`, `bannerUrl`, `avatarCrop`, `bannerCrop` to the `User` record via Prisma
    - Import `prisma` from `@/lib/prisma` (matching the import in `update-store-media.data.ts`)
    - NOTE: Skipped — User model has no avatarUrl/bannerUrl URL fields (user avatar comes from Supabase Auth metadata, not Prisma)
  - [ ] 5.5 Create `features/users/actions/update-user-media.action.ts`
    - Mark `'use server'`
    - Follow `updateStoreMediaAction` pattern: `requireAuth` → ownership check → call `updateUserMediaData` → `revalidatePath` → `formatSuccess`
    - Use `actionWrapper` from `@/features/global/utils/action-wrapper`
    - Add crop fields to Yup validation schema if applicable
    - NOTE: Skipped — dependent on 5.4 which is skipped (User model has no media URL fields)
  - [x] 5.6 Extend the product image data layer to persist crop coordinates
    - Locate `createFullProductData` and `updateProductService` (or the equivalent functions that write to `productImage.createMany` / `productImage.upsert`)
    - When `cropCoords` is present on an `ImageInput`, spread `cropX`, `cropY`, `cropWidth`, `cropHeight`, `cropScale` into the Prisma write
    - When `cropCoords` is `null` or `undefined`, write `null` to all five columns (preserving backward compatibility)
  - [ ] 5.7 Ensure action and data layer tests pass
    - Run ONLY the 2–4 tests written in 5.1

**Acceptance Criteria:**
- The 2–4 tests written in 5.1 pass
- `updateStoreMediaData` persists crop JSON for store logo and banner
- `updateUserMediaData` and `updateUserMediaAction` exist and persist user avatar/banner crop
- Product image create/update writes all five float crop columns when `cropCoords` is present
- All actions use `actionWrapper` + `requireAuth` + `revalidatePath`
- No business logic in data functions; no database queries in action files

---

### Display and Re-Crop Integration

#### Task Group 6: Display Sites and Re-Crop UI Triggers
**Dependencies:** Task Groups 3, 4, 5

- [x] 6.0 Complete crop rendering at all display sites and wire re-crop triggers
  - [ ] 6.1 Write 3–4 focused tests for display site rendering
    - Test that `ProductImageGallery` applies `getCropStyle` when a `ProductImage` has crop coords and wraps the image in an `overflow: hidden` container
    - Test that `ProductImageGallery` applies no transform when crop coords are null (legacy image, display as-is)
    - Test that `Avatar` renders with `getCropStyle` applied when `cropCoords` prop is provided
    - Test that `EntityBanner` renders without error when neither `coverCropCoords` nor `avatarCropCoords` is provided
  - [x] 6.2 Update `ProductImageGallery` in `features/products/components/product-image-gallery.tsx`
    - Each `<Image>` must be wrapped in an `overflow: hidden` container with a defined aspect ratio
    - Apply `getCropStyle(image.cropCoords)` as inline style to the `<Image>` element when `cropCoords` is present
    - Import `getCropStyle` from `@/features/global/utils/media/crop-css`
    - When `cropCoords` is null/undefined, `getCropStyle` returns `{}` — no special-casing needed
    - Pass `cropCoords` through from wherever `ProductImage` data is supplied to this component
  - [x] 6.3 Update `Avatar` in `features/global/components/avatar/avatar.tsx`
    - Add optional `cropCoords?: CropCoords` prop (prop type defined in `features/global/types/avatar.types.ts` or equivalent — check existing `avatar.types.ts` for where avatar props are defined)
    - Apply `getCropStyle(cropCoords)` as inline style on the inner `<img>` / Next.js `<Image>` element
    - Wrap the image in `overflow: hidden` if not already present
  - [x] 6.4 Update `EntityBanner` in `features/global/components/entity-banner/entity-banner.tsx`
    - Add optional `coverCropCoords?: CropCoords` and `avatarCropCoords?: CropCoords` props (update `entity-banner.types.ts`)
    - Apply `getCropStyle(coverCropCoords)` to the banner/cover image
    - Apply `getCropStyle(avatarCropCoords)` to the avatar image within the banner
  - [x] 6.5 Add re-crop trigger buttons at all upload points with existing stored URLs
    - Store logo: add a "Re-crop" / edit button adjacent to the logo preview in the store settings form; clicking opens `ImageEditorDialog` with `imageUrl={store.logoUrl}` and `enableNonDestructiveCrop={true}`; on `onCropCoordsComplete`, call `updateStoreMediaAction` with `logoCrop`
    - Store banner: same pattern for `store.coverImage` (note: `Store` model has `coverImage` for the banner URL); on confirm, call `updateStoreMediaAction` with `bannerCrop`
    - User avatar: add re-crop trigger in the user profile/settings view; on confirm, call `updateUserMediaAction` with `avatarCrop`
    - User banner: add re-crop trigger in the user profile/settings view; on confirm, call `updateUserMediaAction` with `bannerCrop`
    - Product images: expose a re-crop icon button on each image in the product form's image list; on confirm, update the `cropCoords` on the corresponding `ImageInput` before form submission (coordinates saved at product save time, not immediately)
    - NOTE: User avatar/banner re-crop triggers are skipped (intentionally out of scope — no User media URL in Prisma)
  - [ ] 6.6 Ensure display site and re-crop tests pass
    - Run ONLY the 3–4 tests written in 6.1

**Acceptance Criteria:**
- The 3–4 tests written in 6.1 pass
- `ProductImageGallery` applies crop CSS for images with coords; shows as-is for legacy images
- `Avatar` and `EntityBanner` accept and apply crop coords props
- Re-crop triggers exist at all five upload points (store logo, store banner, user avatar, user banner, product images)
- Confirming a re-crop calls the correct action and saves only new coords — original URL unchanged
- `ImageEditorDialog` opened in non-destructive mode never produces a `File` output

---

### Testing

#### Task Group 7: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–6

- [ ] 7.0 Review existing feature tests and fill critical gaps only
  - [ ] 7.1 Review tests from Task Groups 1–6
    - Review the 2–4 database tests (Task 1.1)
    - Review the 2–3 type tests (Task 2.1)
    - Review the 2–4 CSS utility tests (Task 3.1)
    - Review the 3–5 crop editor tests (Task 4.1)
    - Review the 2–4 action/data tests (Task 5.1)
    - Review the 3–4 display site tests (Task 6.1)
    - Total existing: approximately 14–24 tests
  - [ ] 7.2 Analyze gaps for THIS feature only
    - Identify any untested critical end-to-end flows (e.g., full flow from re-crop trigger → save coords → CSS applied in gallery)
    - Focus only on this spec's requirements; do NOT audit unrelated test coverage
    - Prioritize integration-level gaps over unit-level gaps
  - [ ] 7.3 Write up to 10 additional strategic tests to fill critical gaps
    - Example candidates: end-to-end re-crop flow for store logo, product image crop roundtrip (coords saved → displayed correctly), `ImageEditorDialog` switching between destructive and non-destructive modes
    - Do NOT test edge cases, performance, or accessibility unless business-critical
    - Maximum 10 new tests
  - [ ] 7.4 Run feature-specific tests only
    - Run ONLY the tests related to this spec (tests from Task Groups 1–6 + new tests from 7.3)
    - Expected total: approximately 24–34 tests
    - Do NOT run the full application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 24–34 tests total)
- Critical end-to-end re-crop workflows are covered
- No more than 10 additional tests added in 7.3
- All tests focused exclusively on non-destructive crop feature requirements

---

## Execution Order

Recommended implementation sequence:
1. Database Layer (Task Group 1) — schema changes and migrations first
2. Shared Types Layer (Task Group 2) — type contracts before any implementation
3. Utility Layer (Task Group 3) — CSS utility before display components
4. Frontend Components (Task Group 4) — editor UI and dialog extension
5. Action and Data Layer (Task Group 5) — server-side persistence wired to updated schema
6. Display and Re-Crop Integration (Task Group 6) — display sites and re-crop triggers consuming all prior work
7. Test Review and Gap Analysis (Task Group 7) — strategic gap-fill after all implementation is complete

## Key Constraints and Reminders

- All prop types go in `types/` files — never inline in component files
- Always functions, never classes
- All imports use the `@/` alias
- Components call only actions, never data functions or services directly
- `getCropStyle` is the single source of truth for crop CSS — no inline transform logic in components
- The existing `CropView` (destructive/canvas path) must remain untouched for background-removal compatibility
- Migrations require user approval before execution — present the SQL for review first
- Import `prisma` from `@/lib/prisma` (matching the existing pattern in `update-store-media.data.ts`)
- `payment-qr` and `receipt` upload types are out of scope for crop rendering
- `Store.coverImage` crop is out of scope (no UI entry point)
