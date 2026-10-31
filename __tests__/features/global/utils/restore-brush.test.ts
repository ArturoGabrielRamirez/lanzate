/**
 * Restore brush tests
 *
 * The restore brush copies pixels of the ORIGINAL photo back under a round brush. These tests use
 * plain pixel buffers (width, height, RGBA data) so they do not need a canvas.
 */

import { describe, it, expect } from 'bun:test';

import { getBrushRect, restoreBrushPatch } from '@/features/global/utils/media/restore-brush';
import type { PixelBuffer } from '@/features/global/utils/media/restore-brush';

/** A width x height image where every pixel is the same RGBA color. */
function solid(width: number, height: number, rgba: [number, number, number, number]): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data.set(rgba, i * 4);
  return { data, width, height };
}

/** An empty (transparent) patch for the pixels inside a rect. */
function emptyPatch(rect: { width: number; height: number }): PixelBuffer {
  return {
    width: rect.width,
    height: rect.height,
    data: new Uint8ClampedArray(rect.width * rect.height * 4),
  };
}

describe('getBrushRect', () => {
  it('is the square that holds the brush', () => {
    expect(getBrushRect(10, 10, 3, 100, 100)).toEqual({ x: 7, y: 7, width: 7, height: 7 });
  });

  it('is cut to the canvas on every side', () => {
    expect(getBrushRect(1, 1, 5, 100, 100)).toEqual({ x: 0, y: 0, width: 7, height: 7 });
    expect(getBrushRect(98, 98, 5, 100, 100)).toEqual({ x: 93, y: 93, width: 7, height: 7 });
  });

  it('is null when the brush is completely outside the canvas', () => {
    expect(getBrushRect(-50, 10, 5, 100, 100)).toBeNull();
    expect(getBrushRect(10, 500, 5, 100, 100)).toBeNull();
  });
});

describe('restoreBrushPatch', () => {
  const width = 20;
  const height = 20;

  it('gives back the pixels of the original, alpha included, inside the brush', () => {
    // Where the model removed too much the processed image is transparent; the original is not
    const original = solid(width, height, [200, 100, 50, 255]);
    const rect = getBrushRect(10, 10, 3, width, height)!;
    const patch = emptyPatch(rect);

    restoreBrushPatch(patch, rect, original, 10, 10, 3);

    // The center of the brush is the original pixel, with its background and full opacity
    const center = ((10 - rect.y) * rect.width + (10 - rect.x)) * 4;
    expect(Array.from(patch.data.slice(center, center + 4))).toEqual([200, 100, 50, 255]);
  });

  it('leaves untouched what is outside the round brush, including the corners of its square', () => {
    const original = solid(width, height, [255, 255, 255, 255]);
    const rect = getBrushRect(10, 10, 4, width, height)!;
    const patch = emptyPatch(rect);

    restoreBrushPatch(patch, rect, original, 10, 10, 4);

    const alphaAt = (x: number, y: number) => patch.data[((y - rect.y) * rect.width + (x - rect.x)) * 4 + 3];

    expect(alphaAt(10, 10)).toBe(255); // center
    expect(alphaAt(14, 10)).toBe(255); // on the edge of the circle
    expect(alphaAt(6, 6)).toBe(0); // corner of the square, outside the circle
    expect(alphaAt(14, 14)).toBe(0);
  });

  it('copies from the right place of the original when the brush is cut by the corner of the image', () => {
    const original = solid(width, height, [0, 0, 0, 255]);
    // Mark a pixel of the original so we can see it arrives where it should
    original.data.set([9, 8, 7, 255], (2 * width + 3) * 4);

    const rect = getBrushRect(2, 2, 4, width, height)!;
    expect(rect).toEqual({ x: 0, y: 0, width: 7, height: 7 });

    const patch = emptyPatch(rect);
    restoreBrushPatch(patch, rect, original, 2, 2, 4);

    const i = (2 * rect.width + 3) * 4;
    expect(Array.from(patch.data.slice(i, i + 4))).toEqual([9, 8, 7, 255]);
  });

  it('restores only the single pixel under the center with a radius of 0', () => {
    const original = solid(width, height, [1, 2, 3, 255]);
    const rect = getBrushRect(5, 5, 0, width, height)!;
    const patch = emptyPatch(rect);

    restoreBrushPatch(patch, rect, original, 5, 5, 0);

    expect(rect).toEqual({ x: 5, y: 5, width: 1, height: 1 });
    expect(Array.from(patch.data)).toEqual([1, 2, 3, 255]);
  });
});
