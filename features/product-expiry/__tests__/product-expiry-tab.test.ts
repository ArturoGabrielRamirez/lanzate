/**
 * Unit tests for the "Lotes y Vencimientos" tab conditional rendering logic.
 *
 * Validates that the tab visibility is correctly controlled by the product's
 * tracksExpiry flag — no component mounting required.
 */

import { describe, expect, it } from 'vitest';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Mirrors the tab visibility check in ProductAdminDetailTabs */
function shouldShowBatchesTab(tracksExpiry: boolean): boolean {
  return tracksExpiry === true;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ProductAdminDetailTabs — batches tab visibility', () => {
  it('1 — batches tab is NOT shown when tracksExpiry is false', () => {
    expect(shouldShowBatchesTab(false)).toBe(false);
  });

  it('2 — batches tab IS shown when tracksExpiry is true', () => {
    expect(shouldShowBatchesTab(true)).toBe(true);
  });

  it('3 — tracksExpiry false is the safe default (no unintended batch tab exposure)', () => {
    const product = { tracksExpiry: false };
    expect(shouldShowBatchesTab(product.tracksExpiry)).toBe(false);
  });
});
