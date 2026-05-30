# Specification: Non-Destructive Image Crop

## Goal

Replace the current destructive canvas-based crop with a coordinate-based system that preserves the original uploaded URL while rendering the crop effect purely through CSS, and allows users to re-adjust the crop at any time without re-uploading.

## User Stories

- As a store owner, I want to crop my logo, store banner, and product images by dragging and zooming within a fixed frame so that my visuals look polished without losing the original file.
- As a user, I want to re-open the crop editor on an already-uploaded image and adjust the framing so that I can refine my profile without uploading again.

## Specific Requirements

**Crop coordinate storage — ProductImage table**
- Add five new `Float` columns to `ProductImage`: `cropX`, `cropY`, `cropWidth`, `cropHeight`, `cropScale`
- All values are stored as decimal fractions (0.0–1.0), making coordinates resolution-independent
- Prisma schema field names use camelCase (`cropX`) mapped to snake_case via `@map("crop_x")`
- Columns are nullable; `null` on all five means "no crop applied, display as-is"
- Migration name: `add_crop_coords_to_product_image`

**Crop coordinate storage — Store and User models**
- Add `Json?` fields to `Store`: `logoCrop @map("logo_crop")` and `bannerCrop @map("banner_crop")`; `coverImage` does not have its own crop field (no UI entry point currently)
- Add `Json?` fields to `User`: `avatarCrop @map("avatar_crop")` and `bannerCrop @map("banner_crop")`
- The JSON shape is identical to the five-float object: `{ x, y, width, height, scale }` (same 0.0–1.0 convention)
- Migrations are two separate files: `add_crop_coords_to_store` and `add_crop_coords_to_user`

**Shared crop coordinate type**
- Define `CropCoords` interface in `features/global/types/media.types.ts`: `{ x: number; y: number; width: number; height: number; scale: number }`
- Extend `ImageInput` in `features/products/types/product.types.ts` with optional `cropCoords?: CropCoords | null`
- Extend `UpdateStoreMediaInput` in `features/stores/data/update-store-media.data.ts` with optional `logoCrop`, `bannerCrop` of type `CropCoords | null`
- Add a parallel `UpdateUserMediaInput` type for user avatar/banner crop persistence

**New crop editor UX — NonDestructiveCropView component**
- Create `features/global/components/media/editor/non-destructive-crop-view.tsx` as a replacement for the active drag-to-reposition UI
- The component accepts a `src: string` (URL or blob URL) instead of a `File`, enabling re-crop of already-uploaded images without re-upload
- Renders a fixed-aspect-ratio container (frame) with `overflow: hidden`; the image is dragged behind the frame to reposition
- Mouse/touch drag panning updates `x` and `y` offsets; a zoom slider updates `scale`
- On confirm, the component calls `onComplete(coords: CropCoords)` — no canvas, no blob, no file output
- Prop types live in `features/global/types/media.types.ts` as `NonDestructiveCropViewProps`

**ImageEditorDialog integration**
- Extend `ImageEditorDialogProps` with an optional `imageUrl?: string` — when provided, the dialog uses this URL to drive the new crop view instead of reading from `imageFile`
- Add a new tab or mode `'crop-coords'` to distinguish from the existing destructive crop tab; the existing `CropView` (destructive/canvas path) remains for background-removal flow compatibility
- When `enableNonDestructiveCrop` prop is true (default), the dialog renders `NonDestructiveCropView` and calls `onCropCoordsComplete(coords: CropCoords)` instead of `onEditComplete(file: File)`
- Both props (`onEditComplete` and `onCropCoordsComplete`) coexist; callers choose which path to use

**CSS rendering utility**
- Create `features/global/utils/media/crop-css.ts` exporting a single function `getCropStyle(coords: CropCoords): React.CSSProperties`
- The function returns styles for the `<img>` element inside the `overflow: hidden` container using `transform: translate(-X%, -Y%) scale(S)` derived from the stored 0.0–1.0 values
- When `coords` is `null` or `undefined` the function returns `{}` (no transform — display as-is for legacy images)
- This utility is the single source of truth for crop rendering across all display sites

**Display sites — applying crop CSS**
- Update `ProductImageGallery` (`features/products/components/product-image-gallery.tsx`) to wrap each `<Image>` in an `overflow: hidden` container and apply `getCropStyle` when `cropCoords` is present on the image object
- Update the `Avatar` component (`features/global/components/avatar/avatar.tsx`) to accept an optional `cropCoords?: CropCoords` prop and apply `getCropStyle` when set
- Update `EntityBanner` (`features/global/components/entity-banner/entity-banner.tsx`) to accept optional `coverCropCoords` and `avatarCropCoords` props and apply `getCropStyle` to the respective images

**Action and data layer changes**
- Extend `updateStoreMediaAction` and `updateStoreMediaData` to accept and persist `logoCrop` and `bannerCrop`
- Create `updateUserMediaAction` and `updateUserMediaData` (following the same pattern as the store counterparts) to persist `avatarCrop` and `bannerCrop` on the `User` model
- Extend the product create/update data layer (`createFullProductData`, `updateProductService`) to write `cropX/Y/Width/Height/Scale` columns when `cropCoords` is present on an `ImageInput`
- All new server actions live in `'use server'` files and use the existing `actionWrapper` + `requireAuth` pattern

**Re-crop flow for existing uploaded images**
- Upload points that already have a stored URL (store logo, store banner, user avatar, user banner) must expose a "re-crop" trigger button
- Clicking the trigger opens `ImageEditorDialog` in `enableNonDestructiveCrop` mode with `imageUrl` set to the existing stored URL — no file picker or re-upload required
- Confirming saves only the new `CropCoords` via the appropriate action; the URL itself is unchanged

## Existing Code to Leverage

**`features/global/components/media/editor/crop-view.tsx`**
- The existing destructive `CropView` stays unchanged for the background-removal pipeline; the new `NonDestructiveCropView` is a sibling file in the same folder
- Reuse the zoom slider pattern (ZoomIn/ZoomOut buttons + `<input type="range">`) and toolbar layout from `CropView`
- Reuse the confirm/cancel action button row pattern (Check icon, X icon, disabled-while-processing state)

**`features/global/components/media/editor/image-editor-dialog.tsx`**
- The dialog's responsive drawer pattern (`responsive="drawer-mobile"`), tab structure, and `handleOpenChange` / state-reset logic should be preserved and extended rather than replaced
- The `activeFile` flow for BG removal is unaffected; the new non-destructive crop path is additive via the new `onCropCoordsComplete` callback

**`features/global/types/media.types.ts`**
- `UploadType`, `MEDIA_CONFIGS`, and `MediaConfig` already enumerate all five upload types and their aspect ratios — use `MEDIA_CONFIGS[uploadType].aspectRatio` as the source of truth when passing `aspectRatio` to `NonDestructiveCropView`
- `CropViewProps` pattern is the template for `NonDestructiveCropViewProps`

**`features/stores/data/update-store-media.data.ts` + `updateStoreMediaAction`**
- The `UpdateStoreMediaInput` interface and action/data layer two-file split (`data.ts` + `action.ts`) is the exact pattern to replicate for user media updates and for adding crop fields to both models

**`features/products/types/product.types.ts` — `ImageInput`**
- Extend this existing interface with `cropCoords?: CropCoords | null` rather than creating a parallel type; `createFullProductData` and `updateProductService` already spread this interface when writing to `productImage.createMany`

## Out of Scope

- Free-form crop box resizing (aspect ratio is always fixed per upload type)
- Background removal integration changes (existing BG removal pipeline is untouched)
- CDN or server-side image transformation
- Migration of legacy destructively-cropped images (missing coords = display as-is)
- A shared polymorphic `ImageCrop` table
- Removing or replacing the existing destructive `CropView` component (it stays for BG removal compatibility)
- `coverImage` crop on `Store` (no current UI entry point)
- `payment-qr` and `receipt` upload types (not image display contexts that need crop rendering)
