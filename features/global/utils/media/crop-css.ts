import type { CSSProperties } from 'react'

import type { CropCoords } from '@/features/global/types/media.types'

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
  if (coords == null) {
    return {}
  }

  const { x, y, scale } = coords

  // Translate shifts the image so the crop origin aligns with the container top-left,
  // corrected for the scale factor so the visible region matches exactly.
  const translateX = -(x * 100) / scale
  const translateY = -(y * 100) / scale

  return {
    transform: `translate(${translateX}%, ${translateY}%) scale(${scale})`,
    transformOrigin: '0 0',
    width: '100%',
    height: '100%',
  }
}
