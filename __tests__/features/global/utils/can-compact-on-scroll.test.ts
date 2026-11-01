/**
 * canCompactOnScroll Tests
 *
 * A banner that compacts on scroll shortens the page. These tests cover when a page has enough
 * room to scroll for that not to push the banner back and forth.
 */

import { describe, it, expect } from 'bun:test';

import { ENTITY_BANNER_COMPACT_HEADROOM_PX } from '@/features/global/constants/entity-banner.constants';
import { canCompactOnScroll } from '@/features/global/utils/can-compact-on-scroll';

const THRESHOLD = 48;

describe('canCompactOnScroll', () => {
  it('does not compact a page that is a few pixels taller than the window', () => {
    // The settings page: 976 tall in a 958 window
    expect(canCompactOnScroll({ documentHeight: 976, viewportHeight: 958, shrunkBy: 0, threshold: THRESHOLD })).toBe(false);
  });

  it('does not compact a page that fits in the window', () => {
    expect(canCompactOnScroll({ documentHeight: 900, viewportHeight: 958, shrunkBy: 0, threshold: THRESHOLD })).toBe(false);
  });

  it('compacts a page with room for the whole animation and the page getting shorter', () => {
    const documentHeight = 958 + THRESHOLD + ENTITY_BANNER_COMPACT_HEADROOM_PX;
    expect(canCompactOnScroll({ documentHeight, viewportHeight: 958, shrunkBy: 0, threshold: THRESHOLD })).toBe(true);
  });

  it('gives the same answer once the banner has shrunk, because the shrink is added back', () => {
    const fullDocumentHeight = 1100;
    const shrunkBy = 30;
    const atTop = canCompactOnScroll({ documentHeight: fullDocumentHeight, viewportHeight: 958, shrunkBy: 0, threshold: THRESHOLD });
    const compacted = canCompactOnScroll({ documentHeight: fullDocumentHeight - shrunkBy, viewportHeight: 958, shrunkBy, threshold: THRESHOLD });

    expect(compacted).toBe(atTop);
  });
});
