/**
 * Unit tests for deriveExpiryStatus utility.
 *
 * Tests all three possible expiry statuses against date boundary conditions.
 */

import { describe, expect, it } from 'vitest';

import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysFromToday(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

const THRESHOLD = 7;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('deriveExpiryStatus', () => {
  it('1 — expiryDate in the past → EXPIRED', () => {
    const result = deriveExpiryStatus(daysFromToday(-1), THRESHOLD);
    expect(result).toBe('EXPIRED');
  });

  it('2 — expiryDate within threshold window → NEAR_EXPIRY', () => {
    const result = deriveExpiryStatus(daysFromToday(3), THRESHOLD);
    expect(result).toBe('NEAR_EXPIRY');
  });

  it('3 — expiryDate beyond threshold → OK', () => {
    const result = deriveExpiryStatus(daysFromToday(10), THRESHOLD);
    expect(result).toBe('OK');
  });

  it('4 — boundary: expiryDate exactly equals today + threshold → NEAR_EXPIRY', () => {
    const result = deriveExpiryStatus(daysFromToday(THRESHOLD), THRESHOLD);
    expect(result).toBe('NEAR_EXPIRY');
  });
});
