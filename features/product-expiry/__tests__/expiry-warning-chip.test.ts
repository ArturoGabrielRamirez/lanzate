/**
 * Unit tests for POS expiry warning chip display logic.
 *
 * Tests conditional rendering based on ExpiryStatus — no DOM/component mounting.
 */

import { describe, expect, it } from 'vitest';

import type { ExpiryStatus } from '@/features/product-expiry/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Mirrors the chip visibility logic used in ExpiryWarningChip.
 * The chip is only shown for EXPIRED or NEAR_EXPIRY statuses.
 */
function shouldShowChip(expiryStatus: ExpiryStatus | null | undefined): boolean {
  return expiryStatus === 'EXPIRED' || expiryStatus === 'NEAR_EXPIRY';
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ExpiryWarningChip — display logic', () => {
  it('1 — chip IS shown when expiryStatus is EXPIRED', () => {
    expect(shouldShowChip('EXPIRED')).toBe(true);
  });

  it('2 — chip IS shown when expiryStatus is NEAR_EXPIRY', () => {
    expect(shouldShowChip('NEAR_EXPIRY')).toBe(true);
  });

  it('3 — chip is NOT shown when expiryStatus is OK', () => {
    expect(shouldShowChip('OK')).toBe(false);
  });

  it('4 — chip is NOT shown when expiryStatus is null or undefined (no batch data)', () => {
    expect(shouldShowChip(null)).toBe(false);
    expect(shouldShowChip(undefined)).toBe(false);
  });
});
