import type { CropCoords } from '@/features/global/types/media.types'

import type { CSSProperties } from 'react'


/**
 * getCropStyle — converts stored crop coordinates to CSS properties for the `<img>` element.
 *
 * The image must live inside an `overflow: hidden` container with a fixed aspect ratio.
 * This utility is the single source of truth for crop rendering across all display sites.
 *
 * Coordinate convention (0.0–1.0 decimal fractions):
 * - `x`, `y`  — top-left origin of the visible crop window relative to the original image
 * - `scale`   — zoom factor applied to the image (1.0 = 100%, 1.5 = 150%)
 * - `width`, `height` — visible crop window size as fractions of the original image (= 1/scale)
 *
 * CSS strategy:
 * - `transformOrigin: '0 0'` anchors the transform to the image's top-left corner.
 * - `translate(-x * 100 / scale %, -y * 100 / scale %)` shifts the image so the desired
 *   region aligns with the container's top-left corner, accounting for the scale factor.
 * - `scale(scale)` enlarges the image inside the container.
 *
 * @param coords - Stored crop coordinates, or null/undefined for legacy images (no transform).
 * @returns React.CSSProperties to apply as inline style on the `<img>` element.
 */
export function getCropStyle(coords: CropCoords | null | undefined): CSSProperties {
  if (coords == null) return {}

  const { x, y, width, height } = coords

  if (!width || !height) return {}

  // width and height are fractions of the natural image (0.0–1.0).
  // scaleX and scaleY may differ when the crop aspect ratio ≠ image aspect ratio
  // (e.g. a 16:9 crop selection on a 3:4 portrait image).
  // Using separate scaleX/scaleY ensures the correct portion is shown regardless
  // of the container's shape or the image's natural aspect ratio.
  //
  // Formula derivation:
  //   The image element fills the container (100% × 100%).
  //   scaleX = 1/width → element becomes 1/width times the container width.
  //   translateX = -x/width → shifts so the crop origin aligns with container left.
  //     As a % of the pre-scale element size (= container width): -x/width * 100%.
  const scaleX = 1 / width
  const scaleY = 1 / height

  return {
    transform: `translate(${-(x / width) * 100}%, ${-(y / height) * 100}%) scaleX(${scaleX}) scaleY(${scaleY})`,
    transformOrigin: '0 0',
    width: '100%',
    height: '100%',
  }
}
