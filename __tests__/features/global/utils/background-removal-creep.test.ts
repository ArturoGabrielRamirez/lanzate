/**
 * Background removal creep tests
 *
 * While the inference reports nothing the bar keeps moving: it approaches a ceiling without reaching
 * it and never goes below the last real report.
 */

import { describe, it, expect } from 'bun:test';

import { getCreepingPercent } from '@/features/global/utils/media/background-removal-creep';

describe('getCreepingPercent', () => {
  it('is the reported value when no time has passed', () => {
    expect(getCreepingPercent(30, 90, 0, 5000)).toBe(30);
  });

  it('covers half of the remaining distance after one half-life', () => {
    expect(getCreepingPercent(30, 90, 5000, 5000)).toBeCloseTo(60);
  });

  it('keeps growing but never reaches the ceiling', () => {
    const early = getCreepingPercent(30, 90, 10000, 5000);
    const late = getCreepingPercent(30, 90, 60000, 5000);

    expect(late).toBeGreaterThan(early);
    expect(late).toBeLessThan(90);
  });

  it('stays at the reported value when it is already at or above the ceiling', () => {
    expect(getCreepingPercent(95, 90, 5000, 5000)).toBe(95);
    expect(getCreepingPercent(90, 90, 5000, 5000)).toBe(90);
  });

  it('ignores negative time and a missing half-life', () => {
    expect(getCreepingPercent(30, 90, -1000, 5000)).toBe(30);
    expect(getCreepingPercent(30, 90, 5000, 0)).toBe(30);
  });
});
