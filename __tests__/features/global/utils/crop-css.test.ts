/**
 * Crop CSS tests
 *
 * - getCropAspect turns the stored fractions into the real shape of the crop window
 * - getCoverFrameStyle gives a frame with that shape that covers its container without deforming it
 * - getCropStyle (unchanged) is exact when the element has the shape of the crop window
 */

import { describe, it, expect } from 'bun:test';

import { getCoverFrameStyle, getCropAspect, getCropStyle } from '@/features/global/utils/media/crop-css';

const FULL = { x: 0, y: 0, width: 1, height: 1, scale: 1 };

describe('getCropAspect', () => {
  it('is the natural proportion for a crop of the whole image', () => {
    expect(getCropAspect(FULL, 2000, 1000)).toBe(2);
  });

  it('uses the real pixels of the crop window, not the fractions', () => {
    // A window of half the width and the full height of a 2000x1000 image is 1000x1000
    expect(getCropAspect({ x: 0.25, y: 0, width: 0.5, height: 1, scale: 2 }, 2000, 1000)).toBe(1);
  });

  it('is the 3:1 of the store banner crop on the 2133x815 image of the test store', () => {
    // The cropper keeps 3:1 in pixels: width * 2133 / (height * 815) = 3
    const height = 0.4;
    const width = (3 * height * 815) / 2133;

    expect(getCropAspect({ x: 0, y: 0.2, width, height, scale: 1 / width }, 2133, 815)).toBeCloseTo(3, 10);
  });

  it('is undefined without crop, without area or without the natural size', () => {
    expect(getCropAspect(null, 2000, 1000)).toBeUndefined();
    expect(getCropAspect(undefined, 2000, 1000)).toBeUndefined();
    expect(getCropAspect({ ...FULL, width: 0 }, 2000, 1000)).toBeUndefined();
    expect(getCropAspect(FULL, 0, 1000)).toBeUndefined();
    expect(getCropAspect(FULL, 2000, 0)).toBeUndefined();
  });
});

describe('getCoverFrameStyle', () => {
  it('centers the frame in its container', () => {
    const style = getCoverFrameStyle(3);

    expect(style.position).toBe('absolute');
    expect(style.left).toBe('50%');
    expect(style.top).toBe('50%');
    expect(style.transform).toBe('translate(-50%, -50%)');
  });

  it('sizes the frame in container units so it covers on both axes with the given proportion', () => {
    const style = getCoverFrameStyle(3);

    // Wider than the proportion (a 17:1 banner): the width fills, the height follows the 3:1
    // Narrower than the proportion (a 1:1 card): the height fills, the width follows the 3:1
    expect(style.width).toBe('max(100cqw, calc(100cqh * 3))');
    expect(style.height).toBe('max(100cqh, calc(100cqw / 3))');
  });

  /** Mirror of the CSS above in plain numbers, to check the result is a cover and never deforms. */
  function frameSize(aspect: number, containerWidth: number, containerHeight: number) {
    return {
      width: Math.max(containerWidth, containerHeight * aspect),
      height: Math.max(containerHeight, containerWidth / aspect),
    };
  }

  it.each([
    ['a wide banner (17:1)', 2117, 112],
    ['the crop shape itself (3:1)', 900, 300],
    ['a square card', 300, 300],
    ['a tall container', 200, 600],
  ])('keeps the proportion of the crop and covers %s', (_name, containerWidth, containerHeight) => {
    const aspect = 3;
    const frame = frameSize(aspect, containerWidth, containerHeight);

    expect(frame.width / frame.height).toBeCloseTo(aspect, 10);
    expect(frame.width).toBeGreaterThanOrEqual(containerWidth);
    expect(frame.height).toBeGreaterThanOrEqual(containerHeight);
  });

  it('does not deform: on a 17:1 banner it shows a thin strip instead of stretching the 3:1 crop', () => {
    const frame = frameSize(3, 2117, 112);

    // The frame is as wide as the banner and ~5.7 times taller than it (the rest is clipped)
    expect(frame.width).toBe(2117);
    expect(frame.height).toBeCloseTo(2117 / 3, 6);
  });
});

describe('getCropStyle inside the frame', () => {
  it('scales both axes by the same factor when the element has the shape of the crop window', () => {
    // 3:1 crop of a 2:1 image: the window is half the width and the full height... of its own shape
    const naturalWidth = 2000;
    const naturalHeight = 1000;
    const coords = { x: 0.1, y: 0.2, width: 0.6, height: 0.4, scale: 1 / 0.6 };

    const aspect = getCropAspect(coords, naturalWidth, naturalHeight) as number;
    const style = getCropStyle(coords);

    // Frame of that shape: 1200 wide x (1200 / aspect) tall; the image is drawn at 100% of the
    // frame and then scaled by 1/width and 1/height
    const frameWidth = 1200;
    const frameHeight = frameWidth / aspect;
    const drawnWidth = frameWidth / coords.width;
    const drawnHeight = frameHeight / coords.height;

    expect(style.transform).toContain('scaleX(1.6666666666666667)');
    expect(style.transform).toContain('scaleY(2.5)');
    // Pixels per image pixel are the same horizontally and vertically: no deformation
    expect(drawnWidth / naturalWidth).toBeCloseTo(drawnHeight / naturalHeight, 10);
  });
});
