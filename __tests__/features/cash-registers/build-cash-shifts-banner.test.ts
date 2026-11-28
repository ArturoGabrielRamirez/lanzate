/**
 * Banner of the shift history: warns about the unclosed "choque sin conexión" shifts
 * (they are not in the history until closed) and points to the registers screen.
 */

import { describe, expect, it } from 'bun:test';

import { buildCashShiftsBanner } from '@/features/cash-registers/utils/build-cash-shifts-banner';

const HREF = '/stores/lo-de-mauri/operations/cash-registers';

describe('buildCashShiftsBanner', () => {
  it('is null without unclosed conflict shifts', () => {
    expect(buildCashShiftsBanner(0, HREF)).toBeNull();
  });

  it('is a warning with an action to the cash registers screen when there are some', () => {
    const banner = buildCashShiftsBanner(3, HREF);
    expect(banner?.variant).toBe('warning');
    expect(banner?.action?.href).toBe(HREF);
  });

  it('applies the translator it gets (texts, not raw keys)', () => {
    const banner = buildCashShiftsBanner(3, HREF, (key) => `T:${key}`);
    expect(banner?.title).toBe('T:bannerConflictTitle');
    expect(banner?.message).toBe('T:bannerConflictMessage');
    expect(banner?.action?.label).toBe('T:bannerConflictAction');
  });
});
