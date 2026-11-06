/**
 * getLargestCenteredCrop tests
 *
 * The non-destructive crop of a logo is locked to a square, and it started at 90% of the image,
 * which left margins out even when the image was nearly square. It now starts as big as it can be.
 */

import { describe, it, expect } from 'bun:test';

import { getLargestCenteredCrop } from '@/features/global/utils/media/get-largest-centered-crop';

describe('getLargestCenteredCrop', () => {
  it('covers a square image completely when the crop is square', () => {
    expect(getLargestCenteredCrop(1, 500, 500)).toEqual({ unit: '%', x: 0, y: 0, width: 100, height: 100 });
  });

  it('uses the full height of an image that is wider than the crop, centered horizontally', () => {
    // 611 x 562: the biggest square is 562 x 562
    const crop = getLargestCenteredCrop(1, 611, 562);

    expect(crop.height).toBe(100);
    expect(crop.width).toBeCloseTo((562 / 611) * 100);
    expect(crop.x).toBeCloseTo((100 - crop.width) / 2);
    expect(crop.y).toBe(0);
  });

  it('uses the full width of an image that is taller than the crop, centered vertically', () => {
    const crop = getLargestCenteredCrop(1, 400, 800);

    expect(crop.width).toBe(100);
    expect(crop.height).toBe(50);
    expect(crop.y).toBe(25);
  });

  it('keeps the aspect ratio in pixels, not in percent', () => {
    for (const [aspect, w, h] of [[3, 1200, 900], [3, 3000, 400], [16 / 9, 800, 800], [0.5, 640, 480]] as const) {
      const crop = getLargestCenteredCrop(aspect, w, h);

      expect((crop.width * w) / (crop.height * h)).toBeCloseTo(aspect);
      expect(crop.width).toBeLessThanOrEqual(100 + 1e-9);
      expect(crop.height).toBeLessThanOrEqual(100 + 1e-9);
    }
  });
});
