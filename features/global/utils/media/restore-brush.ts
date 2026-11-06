/** What the brush needs from an ImageData, so it also works with plain objects. */
export type PixelBuffer = Pick<ImageData, 'data' | 'width' | 'height'>

export interface BrushRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The square that holds a round brush at (centerX, centerY), cut to the canvas.
 * Reading and writing only this square (instead of the whole canvas) keeps the brush fast on big images.
 *
 * @returns null when the brush is completely outside the canvas.
 */
export function getBrushRect(
  centerX: number,
  centerY: number,
  radius: number,
  canvasWidth: number,
  canvasHeight: number,
): BrushRect | null {
  const left = Math.max(Math.floor(centerX - radius), 0)
  const top = Math.max(Math.floor(centerY - radius), 0)
  const right = Math.min(Math.floor(centerX + radius) + 1, canvasWidth)
  const bottom = Math.min(Math.floor(centerY + radius) + 1, canvasHeight)

  if (right <= left || bottom <= top) return null

  return { x: left, y: top, width: right - left, height: bottom - top }
}

/**
 * Copies, inside the round brush at (centerX, centerY), the pixels of `source` over `patch`.
 *
 * `patch` holds the pixels of the canvas inside `rect` (what getImageData(rect) returns) and
 * `source` is the whole image they are restored from. For the background remover that is the
 * original photo, so the brush gives back what the model took away, background included.
 */
export function restoreBrushPatch(
  patch: PixelBuffer,
  rect: BrushRect,
  source: PixelBuffer,
  centerX: number,
  centerY: number,
  radius: number,
): void {
  const radiusSquared = radius * radius

  for (let row = 0; row < rect.height; row += 1) {
    const y = rect.y + row
    const dy = y - centerY

    for (let column = 0; column < rect.width; column += 1) {
      const x = rect.x + column
      const dx = x - centerX
      if (dx * dx + dy * dy > radiusSquared) continue

      const target = (row * rect.width + column) * 4
      const origin = (y * source.width + x) * 4

      patch.data[target] = source.data[origin]
      patch.data[target + 1] = source.data[origin + 1]
      patch.data[target + 2] = source.data[origin + 2]
      patch.data[target + 3] = source.data[origin + 3]
    }
  }
}
