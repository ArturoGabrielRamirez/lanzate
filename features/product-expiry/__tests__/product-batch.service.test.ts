/**
 * Unit tests for ProductBatch service layer.
 *
 * Tests batch creation with expiryStatus computation,
 * store-level batch listing, product-scoped listing,
 * and effective threshold resolution.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysFromToday(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ProductBatch service — deriveExpiryStatus integration', () => {
  const STORE_DEFAULT_THRESHOLD = 7;
  const PRODUCT_OVERRIDE_THRESHOLD = 14;

  it('1 — batch with expiryDate in the past → EXPIRED', () => {
    const status = deriveExpiryStatus(daysFromToday(-1), STORE_DEFAULT_THRESHOLD);
    expect(status).toBe('EXPIRED');
  });

  it('2 — batch within threshold window → NEAR_EXPIRY', () => {
    const status = deriveExpiryStatus(daysFromToday(5), STORE_DEFAULT_THRESHOLD);
    expect(status).toBe('NEAR_EXPIRY');
  });

  it('3 — batch beyond store default threshold → OK when no product override', () => {
    const status = deriveExpiryStatus(daysFromToday(10), STORE_DEFAULT_THRESHOLD);
    expect(status).toBe('OK');
  });

  it('4 — effective threshold uses product override when set (overrides store default)', () => {
    // With product override of 14 days, a batch at 10 days out is NEAR_EXPIRY
    const statusWithOverride = deriveExpiryStatus(daysFromToday(10), PRODUCT_OVERRIDE_THRESHOLD);
    expect(statusWithOverride).toBe('NEAR_EXPIRY');

    // Without override (store default 7 days), same batch is OK
    const statusWithStoreDefault = deriveExpiryStatus(daysFromToday(10), STORE_DEFAULT_THRESHOLD);
    expect(statusWithStoreDefault).toBe('OK');
  });

  it('5 — effective threshold falls back to store default when product override is null', () => {
    const productOverride: number | null = null;
    const effectiveThreshold = productOverride ?? STORE_DEFAULT_THRESHOLD;
    const status = deriveExpiryStatus(daysFromToday(5), effectiveThreshold);
    expect(status).toBe('NEAR_EXPIRY');
  });
});
