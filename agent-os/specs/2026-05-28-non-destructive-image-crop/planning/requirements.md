# Spec Requirements: Non-Destructive Image Crop

## Initial Description

"Non-destructive image crop: save crop coordinates + drag to reposition instead of replacing the original image"

Key points from verbatim intent:
- Save crop coordinates rather than cropping and storing a new image
- Drag to reposition the image within the crop frame
- Original image is preserved at all times
- No destructive replacement of the original upload

## Requirements Discussion

### First Round Questions

**Q1:** I assume all image upload types in the platform should support non-destructive crop. Is that correct, or should we limit this to specific upload types for now?
**Answer:** All upload types should support it: product-image, store-logo, store-banner, user-avatar, and user-banner.

**Q2:** For storing crop coordinates, I'm thinking of two strategies: (a) a single shared `ImageCrop` table referenced by all image-owning models, or (b) adding crop fields directly to each model or a per-model JSON column. Which approach do you prefer?
**Answer:** No separate `ImageCrop` table. For `ProductImage` (which has its own table) add direct columns: `cropX`, `cropY`, `cropWidth`, `cropHeight`, `cropScale` (floats/decimals stored as percentages). For single-image fields (store logo, banner, cover, user avatar, banner) add a `Json?` crop column per model — e.g. `Store.logoCrop`, `Store.bannerCrop`, `User.avatarCrop`, etc.

**Q3:** For rendering cropped images, I'm thinking pure CSS — an `overflow: hidden` container with `object-position` or CSS `transform` calculated from stored coordinates, with no server-side processing or CDN image transformations. Does that work, or do you want server-side/CDN processing?
**Answer:** CSS pure — `overflow: hidden` container with CSS `transform` / `object-position` calculated from stored coordinates. No CDN or server-side processing.

**Q4:** For the crop editor interaction, I'm assuming a fixed-aspect-ratio frame where the user drags the image behind the frame to reposition it, plus a zoom/scale slider or pinch gesture. Is that the intended UX?
**Answer:** Yes — fixed aspect ratio frame, user drags image behind it to reposition, plus zoom/scale control.

**Q5:** For existing images that were already destructively cropped before this feature, should we try to detect or migrate them, or simply treat missing crop coordinates as "show as-is"?
**Answer:** Old images were destructively cropped; their URLs already point to cropped versions. No crop coordinates = show as-is. No migration needed. Only new or re-edited images get coordinates.

**Q6:** If a user wants to adjust the crop on an image they already uploaded, should they be able to re-open the crop editor without re-uploading the file, since the original URL is preserved?
**Answer:** Yes — since the original URL is always stored, users can adjust crop on already-uploaded images. The editor loads the original URL, saves new coordinates, no re-upload required.

**Q7:** What is explicitly out of scope for this spec?
**Answer:** Free-form crop box resizing, background removal integration, and CDN/server-side image processing are all out of scope.

### Existing Code to Reference

No similar existing features were identified for reference by the user. The spec-writer should independently explore the following areas of the codebase:
- Existing image upload components (product images, store logo/banner, user avatar/banner)
- Current `ProductImage` model and any existing image-handling utilities
- `Store` and `User` Prisma models for where new JSON crop columns will be added
- Any existing CSS patterns used for image display containers (aspect-ratio, object-fit, overflow)

### Follow-up Questions

No follow-up questions were needed.

## Visual Assets

### Files Provided

No visual assets provided.

### Visual Insights

No visual assets to analyze.

## Requirements Summary

### Functional Requirements

- Store crop coordinates for all image types: product-image, store-logo, store-banner, user-avatar, user-banner
- Crop editor presents a fixed-aspect-ratio frame; the image is dragged behind the frame to reposition; a zoom/scale control adjusts the image scale within the frame
- Crop coordinates are stored as decimal percentages (not pixel values) to remain resolution-independent
- `ProductImage` table receives five direct float/decimal columns: `cropX`, `cropY`, `cropWidth`, `cropHeight`, `cropScale`
- `Store` model receives per-field JSON crop columns: `logoCrop`, `bannerCrop` (and any other single-image fields on Store)
- `User` model receives per-field JSON crop columns: `avatarCrop`, `bannerCrop` (and any other single-image fields on User)
- JSON crop objects contain the same five keys: `{ x, y, width, height, scale }` as floats/decimals
- Rendering applies crop via CSS only: `overflow: hidden` container with CSS `transform` or `object-position` derived from stored coordinates; no server-side or CDN processing
- Images with no crop coordinates (legacy destructively-cropped images) are displayed as-is without any transform applied
- Original image URL is always preserved; users can re-open the crop editor on an existing image to adjust coordinates without re-uploading
- Crop editor is accessible from each upload point in the UI (product form, store settings, user profile)

### Reusability Opportunities

- Existing image upload components should be located and extended to open the crop editor after a file is selected
- The crop editor UI component should be built as a single shared component usable across all upload contexts
- The CSS rendering helper (converting stored coordinates to CSS values) should be a single shared utility function used wherever cropped images are displayed
- Existing Prisma migration patterns in the codebase should be followed for adding new columns and JSON fields

### Scope Boundaries

**In Scope:**
- Non-destructive crop for product-image, store-logo, store-banner, user-avatar, user-banner
- Crop editor with drag-to-reposition and zoom/scale control, fixed aspect ratio frame
- Storing crop coordinates as percentages in `ProductImage` table columns and as JSON fields on `Store` and `User` models
- CSS-only rendering of cropped images using stored coordinates
- Backward compatibility: images without coordinates display as-is
- Re-cropping already-uploaded images without re-uploading

**Out of Scope:**
- Free-form crop box resizing (aspect ratio is always fixed)
- Background removal integration
- CDN or server-side image processing/transformation
- Migration of legacy destructively-cropped images
- A shared `ImageCrop` table or polymorphic crop association

### Technical Considerations

- Coordinates stored as percentages (0.0–1.0 or 0–100) to be resolution-independent; the spec-writer should pick one convention and apply it consistently
- `ProductImage` columns use Prisma `Float` or `Decimal` type; JSON fields on `Store` and `User` use `Json?` Prisma type
- CSS rendering: the shared utility receives stored coordinates and returns CSS property values (`transform: translate(...)  scale(...)` or `object-position`) applied to the image element inside an `overflow: hidden` container
- The crop editor component must handle both initial crop (new upload) and re-crop (existing image URL loaded directly)
- Fixed aspect ratio per upload type must be defined and passed to the crop editor component (e.g., square for avatar/logo, wide for banner, variable for product)
- All new Prisma columns require migrations following the project's existing migration conventions
- Frontend components follow the project pattern: components call only actions, never services or data layers directly
- All new types (crop coordinate shape, editor props) go in `types/` files, not inline
