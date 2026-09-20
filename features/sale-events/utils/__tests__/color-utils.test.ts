/**
 * Unit tests for color-utils.ts
 *
 * Pure function tests — no DOM, no snapshots, no side effects.
 *
 * 1. getContrastTextColor — very dark hex → '#ffffff'
 * 2. getContrastTextColor — very light hex → '#000000'
 * 3. getContrastTextColor — mid-range color near 4.5:1 boundary (dark side → white)
 * 4. shiftColorLuminance — positive amount → lightens each channel
 * 5. shiftColorLuminance — negative amount → darkens each channel
 */

import { describe, expect, it } from 'vitest';

import {
  getContrastTextColor,
  shiftColorLuminance,
} from '@/features/sale-events/utils/color-utils';

describe('getContrastTextColor', () => {
  it('1 — very dark background (#1a1a2e) → white text', () => {
    expect(getContrastTextColor('#1a1a2e')).toBe('#ffffff');
  });

  it('2 — very light background (#f0f0f0) → black text', () => {
    expect(getContrastTextColor('#f0f0f0')).toBe('#000000');
  });

  it('3 — mid-dark color (#555555) is close to boundary; white yields higher contrast', () => {
    // #555555 has L ≈ 0.0929; contrast with white ≈ 10.7:1, black ≈ 1.97:1
    expect(getContrastTextColor('#555555')).toBe('#ffffff');
  });
});

describe('shiftColorLuminance', () => {
  it('4 — positive amount lightens each channel', () => {
    // #404040 → each channel 0x40 = 64; +40 → 104 = 0x68 → '#686868'
    expect(shiftColorLuminance('#404040', 40)).toBe('#686868');
  });

  it('5 — negative amount darkens each channel', () => {
    // #c0c0c0 → each channel 0xc0 = 192; −40 → 152 = 0x98 → '#989898'
    expect(shiftColorLuminance('#c0c0c0', -40)).toBe('#989898');
  });
});
