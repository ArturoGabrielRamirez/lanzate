/**
 * Canvas pointer tests
 *
 * mapPointerToCanvas turns the position of the mouse into a pixel of the canvas the user is drawing
 * on. The brush of the background remover measured it against a canvas inside a hidden container,
 * whose box is 0 x 0, so the coordinates were infinite and nothing was drawn.
 */

import { describe, it, expect } from 'bun:test';

import { mapPointerToCanvas } from '@/features/global/utils/media/canvas-pointer';

describe('mapPointerToCanvas', () => {
  it('is the pixel under the mouse when the canvas is shown at its own size', () => {
    const rect = { left: 100, top: 50, width: 480, height: 360 };

    expect(mapPointerToCanvas(220, 140, rect, 480, 360)).toEqual({ x: 120, y: 90 });
  });

  it('scales the position when the canvas is shown smaller than its pixels', () => {
    // A 480x360 canvas shown at half size
    const rect = { left: 0, top: 0, width: 240, height: 180 };

    expect(mapPointerToCanvas(120, 90, rect, 480, 360)).toEqual({ x: 240, y: 180 });
  });

  it('scales the position when the canvas is zoomed in', () => {
    // CSS zoom is part of getBoundingClientRect: the same 480x360 canvas shown at 200 %
    const rect = { left: 10, top: 10, width: 960, height: 720 };

    expect(mapPointerToCanvas(490, 370, rect, 480, 360)).toEqual({ x: 240, y: 180 });
  });

  it('scales each axis on its own', () => {
    const rect = { left: 0, top: 0, width: 200, height: 100 };

    expect(mapPointerToCanvas(100, 50, rect, 400, 400)).toEqual({ x: 200, y: 200 });
  });

  it('is null, not infinite, when the canvas has no box on screen (hidden)', () => {
    const hidden = { left: 0, top: 0, width: 0, height: 0 };

    expect(mapPointerToCanvas(300, 200, hidden, 480, 360)).toBeNull();
  });

  it('is null when only one side of the box is empty', () => {
    expect(mapPointerToCanvas(10, 10, { left: 0, top: 0, width: 0, height: 100 }, 480, 360)).toBeNull();
    expect(mapPointerToCanvas(10, 10, { left: 0, top: 0, width: 100, height: 0 }, 480, 360)).toBeNull();
  });
});
