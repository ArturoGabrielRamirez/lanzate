/**
 * Maps the position of the mouse to a pixel of a canvas.
 *
 * `rect` is the box the canvas has on screen (getBoundingClientRect of the canvas the user is
 * drawing on, which already includes any CSS zoom) and `width` x `height` its size in pixels.
 *
 * @returns null when the box has no size. That is what a canvas inside a hidden container
 * reports, and dividing by it gave infinite coordinates, so nothing was ever drawn.
 */
export function mapPointerToCanvas(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  width: number,
  height: number,
): { x: number; y: number } | null {
  if (!rect.width || !rect.height) return null

  return {
    x: (clientX - rect.left) * (width / rect.width),
    y: (clientY - rect.top) * (height / rect.height),
  }
}
