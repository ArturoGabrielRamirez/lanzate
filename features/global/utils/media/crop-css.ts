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

/**
 * Proportion (width / height) of the crop window in pixels. The stored coordinates are fractions
 * of the natural image, so the natural size is needed to turn them into the real shape.
 *
 * @returns undefined when the crop has no area or the image has no size yet.
 */
export function getCropAspect(
  coords: CropCoords | null | undefined,
  naturalWidth: number,
  naturalHeight: number,
): number | undefined {
  if (coords == null || !coords.width || !coords.height) return undefined
  if (!naturalWidth || !naturalHeight) return undefined

  return (coords.width * naturalWidth) / (coords.height * naturalHeight)
}

/**
 * Style of a frame that has the proportion of the crop window and covers its container without
 * deforming it, like `object-fit: cover`: it is centered and as big as needed to fill the
 * container on both axes, and what overflows is clipped by the container.
 *
 * `getCropStyle` is only right when the element it styles has the proportion of the crop window.
 * Put the image inside this frame and that is always true, whatever shape the container has (a
 * store banner is ~17:1 on a wide screen while the crop is 3:1).
 *
 * The container must be positioned, clip its overflow and have `container-type: size`
 * (see COVER_CONTAINER_STYLE), because the frame is sized with container units.
 */
export function getCoverFrameStyle(aspect: number): CSSProperties {
  return {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: `max(100cqw, calc(100cqh * ${aspect}))`,
    height: `max(100cqh, calc(100cqw / ${aspect}))`,
    transform: 'translate(-50%, -50%)',
  }
}

/** Style for the container of a cover frame: it measures the frame in container units. */
export const COVER_CONTAINER_STYLE: CSSProperties = { containerType: 'size' }

