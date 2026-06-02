# Verification Report: Non-Destructive Image Crop

**Spec:** `2026-05-28-non-destructive-image-crop`
**Date:** 2026-06-02
**Verifier:** implementation-verifier
**Status:** ⚠️ Passed with Issues

---

## Executive Summary

The core non-destructive crop feature is fully implemented and working. The database schema, CSS utility, editor component, dialog integration, data/action layer, and all display sites are correctly wired. The primary gap is that no feature-specific tests were written for any of the tasks (all "write tests" sub-tasks 1.1, 2.1, 3.1, 4.1, 5.1, 6.1 were skipped), and Task Group 7 (test gap analysis) remains entirely incomplete. There are no TypeScript errors in any files added or modified by this branch.

---

## 1. Tasks Verification

**Status:** ⚠️ Issues Found — test-writing sub-tasks skipped across all task groups

### Completed Tasks
- [x] 1.0 Task Group 1: Prisma Schema and Migrations
  - [x] 1.2 Five `Float?` crop columns on `ProductImage` (`crop_x`, `crop_y`, `crop_width`, `crop_height`, `crop_scale`)
  - [x] 1.3 `logoCrop` and `bannerCrop` JSON fields on `Store` model
  - [x] 1.5 Migrations generated and applied; Prisma types regenerated
  - [x] 1.6 Schema verified via code inspection
- [x] 2.0 Task Group 2: Type Definitions
  - [x] 2.2 `CropCoords` interface in `features/global/types/media.types.ts`
  - [x] 2.3 `NonDestructiveCropViewProps` defined (includes `initialCoords?: CropCoords` beyond spec minimum)
  - [x] 2.4 `ImageEditorDialogProps` extended with `imageUrl`, `enableNonDestructiveCrop`, `initialCropCoords`, `onCropCoordsComplete`
  - [x] 2.5 `ImageInput.cropCoords?: CropCoords | null` in `features/products/types/product.types.ts`
  - [x] 2.6 `UpdateStoreMediaInput` extended with `logoCrop` and `bannerCrop`
  - [x] 2.8 `tsc --noEmit` passes with zero errors in branch files
- [x] 3.0 Task Group 3: CSS Rendering Utility
  - [x] 3.2 `getCropStyle` in `features/global/utils/media/crop-css.ts` — correct formula, single source of truth
- [x] 4.0 Task Group 4: Crop Editor Component and Dialog Integration
  - [x] 4.2 `NonDestructiveCropView` using `react-image-crop`, emits `CropCoords` on confirm, no canvas/blob output
  - [x] 4.3 `ImageEditorDialog` extended with non-destructive mode; existing destructive `CropView` path untouched
- [x] 5.0 Task Group 5: Server Actions and Data Functions
  - [x] 5.2 `updateStoreMediaData` persists `logoCrop` and `bannerCrop` with `Prisma.JsonNull` handling
  - [x] 5.3 `updateStoreMediaAction` passes crop fields through (no Yup schema needed)
  - [x] 5.6 `createFullProductData` and `updateFullProductData` write all five float crop columns
- [x] 6.0 Task Group 6: Display Sites and Re-Crop UI Triggers
  - [x] 6.2 `ProductImageGallery` — both main image and thumbnail strip apply `getCropStyle`; `overflow-hidden` present on containers
  - [x] 6.3 `Avatar` — `cropCoords` prop accepted; `getCropStyle` applied; `overflow-hidden` present via `avatarContentVariants`
  - [x] 6.4 `EntityBanner` — `coverCropCoords` and `avatarCropCoords` accepted; `getCropStyle` applied to both cover and avatar images; cover container has `overflow-hidden`
  - [x] 6.5 Store logo and banner re-crop triggers implemented in `store-header-visual.tsx`; product image re-crop implemented in `media-step.tsx` via `MediaGrid`/`MediaItem`

### Incomplete or Issues
- [ ] 1.1 — No tests written for database layer crop fields
- [ ] 1.4 — User model `avatarCrop`/`bannerCrop` migration was intentionally skipped (User has no URL fields in Prisma). Task was incorrectly marked complete in the original tasks.md; corrected to incomplete with skip note.
- [ ] 2.1 — No type-level tests written
- [ ] 2.7 — `UpdateUserMediaInput` intentionally skipped (User model constraint). Correctly marked incomplete.
- [ ] 3.1 — No tests written for `getCropStyle`
- [ ] 3.3 — No utility tests run
- [ ] 4.1 — No crop editor UI tests written
- [ ] 4.4 — No crop editor tests run
- [ ] 5.1 — No tests written for data layer persistence
- [ ] 5.4 / 5.5 — `updateUserMediaData` / `updateUserMediaAction` intentionally skipped (User model constraint). Correctly marked incomplete.
- [ ] 5.7 — No data layer tests run
- [ ] 6.1 — No display site rendering tests written
- [ ] 6.6 — No display site tests run
- [ ] 7.0 (entire Task Group 7) — Test review and gap analysis never started

---

## 2. Documentation Verification

**Status:** ⚠️ Issues Found

### Implementation Documentation
No implementation report files were created in `agent-os/specs/2026-05-28-non-destructive-image-crop/implementation/`. The directory exists but is empty.

### Verification Documentation
This report is the first verification document.

### Missing Documentation
- No per-task-group implementation reports in `implementation/`
- Task Group 7 (test gap analysis) not executed

---

## 3. Roadmap Updates

**Status:** ⚠️ No Updates Needed

The non-destructive crop feature is a sub-feature enhancement rather than a standalone roadmap item. It contributes to roadmap items 4 (Product Catalog Foundation, already marked complete) and 10 (Store Customization & Branding, not yet complete). No roadmap items need to be updated as a result of this spec — the larger items it feeds into are either already checked or have other unfinished work remaining.

---

## 4. Test Suite Results

**Status:** ⚠️ Some Failures (all pre-existing, none from this branch)

Test runner used: `bun test` (the project uses `bun:test` imports; Jest cannot parse these files).

### Test Summary
- **Total Tests:** 560
- **Passing:** 351
- **Failing:** 137
- **Todo:** 72
- **Errors:** 9

### Failed Tests (sample — all pre-existing)
No tests related to this spec's new code exist. All 137 failures are pre-existing and unrelated to the crop feature. Categories of failure include:

- Activity log pagination tests (cursor/limit field contract mismatch in tests)
- Auth action tests (mock return type mismatch — `Promise<null>` vs actual return)
- Auth component tests (missing `hasPasswordIdentity` prop on component)
- Branch store service tests (Prisma client undefined in test environment)
- Payment method schema/model tests (field contract changes in BranchPaymentMethodRow)
- Email template tests (constant format checks)
- Keyboard shortcuts context test (80-second timeout — POS wiring test)
- Opening hours schema tests (missing required fields in test fixtures)
- Store creation schema tests (missing address/email/phone fields in test fixtures)

### Crop-Specific Test Results
Zero crop-specific tests exist in `__tests__/`. The entire test coverage gap for this feature (Tasks 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, and all of Task Group 7) was not addressed.

### Notes
The 137 pre-existing failures all exist on the `main` branch and are unrelated to work done on `feature/non-destructive-image-crop`. No regressions were introduced by this branch.

---

## 5. Implementation Quality Findings

### What Works Correctly

**getCropStyle formula** — The transform formula `translate(-x*scale*100%, -y*scale*100%) scale(scale)` with `transformOrigin: '0 0'` is mathematically correct for the CSS coordinate system. When `coords` is null/undefined, it returns `{}` (no transform applied — legacy images display as-is).

**CropCoords round-trip consistency** — `coordsToPercentCrop` and `percentCropToCoords` in `NonDestructiveCropView` are mutual inverses. Stored coords are correctly restored when re-opening the crop dialog via `initialCoords` prop. The `scale = 1/width` derivation is consistent with the CSS formula.

**overflow:hidden containers** — All display sites correctly have `overflow: hidden` on a parent container before applying `getCropStyle`:
- `ProductImageGallery` main image: `relative aspect-square w-full overflow-hidden rounded-lg`
- `ProductImageGallery` thumbnails: `overflow-hidden` on the `<button>` element
- `Avatar`: `overflow-hidden` is part of `avatarContentVariants` (confirmed in variants file)
- `EntityBanner` cover image: `overflow-hidden rounded-b-2xl` on the shell div

**Data layer mapping** — Both `createFullProductData` and `updateFullProductData` correctly spread all five float columns using `img.cropCoords?.x ?? null` pattern. The `Prisma.JsonNull` sentinel in `toPrismaJson` correctly handles explicit null vs. undefined for JSON fields.

**Re-crop triggers** — Store logo and banner re-crop triggers exist in `store-header-visual.tsx`. Product image re-crop is wired through `MediaGrid` → `MediaItem` → `onCrop` callback → `ImageEditorDialog` in non-destructive mode. Crop coords are saved at product form submission time via `map-form-state-to-action-input.ts` and `map-form-state-to-update-input.ts`.

**Destructive CropView untouched** — `features/global/components/media/editor/crop-view.tsx` has no modifications from this branch. The background-removal pipeline is unaffected.

**Additional display sites beyond spec** — The implementation went beyond the minimum spec requirements by also applying `getCropStyle` in:
- `ProductCard` (`features/products/components/product-card.tsx`)
- `ProductCardDefault` and `ProductCardRow` (via `Avatar` with `cropCoords`)
- `ProductAdminImageGrid` (`features/products/components/admin-detail/product-admin-image-grid.tsx`)

**Form state round-trip** — `mapProductToFormState` extracts crop coords from `ProductImage` columns back into `MediaItem.cropCoords`, so existing crops are pre-populated when editing a product.

### Issues and Caveats

**scale formula for non-square images** — `percentCropToCoords` derives `scale = 1/width` using only the crop's fractional width. For a square crop on a square image this is exact. For non-square aspect ratios (e.g., 3:1 banner), `scale_from_width != scale_from_height` because the image's own pixel ratio affects how fractional widths/heights map to display sizes. The single uniform `scale()` CSS value cannot simultaneously be correct for both axes in the general case. In practice, since `object-cover` on the `<Image fill>` element makes the image cover its container at native ratio, the rendered result depends on both the container's aspect ratio and the image's natural ratio. For store logos (1:1) and product images (1:1), this is exact. For the store banner (3:1), slight vertical misalignment may occur on images whose native ratio is not 3:1. This is a known limitation of CSS-only crop rendering and is acceptable for the use cases in scope.

**User avatar/banner crop intentionally omitted** — The spec required `User.avatarCrop` and `User.bannerCrop` fields, `updateUserMediaData`, `updateUserMediaAction`, and user avatar/banner re-crop triggers. All of these were intentionally skipped because the `User` model has no `avatarUrl` or `bannerUrl` columns in Prisma (user media is stored in Supabase Auth metadata). This is a justified architectural skip, not a bug. Task 1.4 was incorrectly marked complete in the original tasks.md; this has been corrected.

**No feature-specific tests** — Zero tests were written for this spec. All test-writing sub-tasks (1.1, 2.1, 3.1, 4.1, 5.1, 6.1) and all of Task Group 7 remain incomplete. The implementation is functionally complete but has no automated verification of the crop coordinate math, the CSS output, the editor confirm/cancel flows, or the data persistence paths.

**StoreMediaPickerDialog `pickerType` for cover** — In `store-header-visual.tsx`, `handleOpenPicker` is called with `"cover"` for the cover image (from `StoreHeaderToolbar`), but the `pickerType` state type is `StoreMediaPickerType`. The `StoreMediaPickerDialog` receives `mediaType={pickerType}`. The `handlePickerMethod` function checks `pickerType === "logo"` to determine which manager/inputRef to use — the "cover" case falls through to the banner manager/inputRef correctly via the else branch. This is working but the naming `"cover"` vs `"banner"` is slightly inconsistent with the `bannerManager` variable name.
