/**
 * Unit tests for generate-flyer.service.ts layout logic.
 *
 * Tests are scoped to the pure layout helper functions exported from the service.
 * Satori and @resvg/resvg-js are mocked so they do not run in the test context.
 *
 * 1. formatDiscountDisplay — PERCENTAGE → "X% OFF"
 * 2. formatDiscountDisplay — FIXED_PRICE → "$ X OFF"
 * 3. formatDiscountDisplay — COMBO_PRICE → bundle price string
 * 4. getScopeLineText — ALL_STORE → empty string (no scope line)
 * 5. getScopeLineText — SPECIFIC_PRODUCTS ≤ 3 → joined names
 * 6. getScopeLineText — SPECIFIC_PRODUCTS > 3 → "En productos seleccionados"
 * 7. getScopeLineText — BUNDLE → bundle name (truncated)
 * 8. truncateName — names longer than 40 chars get ellipsis
 * 9. truncateName — names ≤ 40 chars are unchanged
 */

import { describe, expect, it, mock, vi } from 'bun:test';

// ─── Mocks (must run before imports of the module under test) ─────────────────

mock.module('satori', () => ({
  default: vi.fn().mockResolvedValue('<svg></svg>'),
}));

mock.module('@resvg/resvg-js', () => ({
  Resvg: vi.fn().mockImplementation(() => ({
    render: vi.fn().mockReturnValue({
      asPng: vi.fn().mockReturnValue(Buffer.from('fake-png')),
    }),
  })),
}));

mock.module('node:fs', () => ({
  readFileSync: vi.fn().mockReturnValue(Buffer.from('fake-font')),
}));

// ─── Import helpers after mocks ───────────────────────────────────────────────

import {
  formatDiscountDisplay,
  getScopeLineText,
  truncateName,
} from '@/features/sale-events/services/generate-flyer.service';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: 'event-001',
    name: 'Test Event',
    discountType: SaleEventDiscountType.PERCENTAGE,
    value: { toNumber: () => 20 },
    scope: SaleEventScope.ALL_STORE,
    saleEventProducts: [],
    bundle: null,
    ...overrides,
  };
}

// ─── formatDiscountDisplay tests ──────────────────────────────────────────────

describe('formatDiscountDisplay', () => {
  it('1 — PERCENTAGE → "20% OFF"', () => {
    const event = makeEvent({ discountType: SaleEventDiscountType.PERCENTAGE, value: { toNumber: () => 20 } });
    // @ts-expect-error partial mock
    expect(formatDiscountDisplay(event)).toBe('20% OFF');
  });

  it('2 — FIXED_PRICE → "$ 1.500" (formatted final price, no OFF)', () => {
    const event = makeEvent({ discountType: SaleEventDiscountType.FIXED_PRICE, value: { toNumber: () => 1500 } });
    // @ts-expect-error partial mock
    expect(formatDiscountDisplay(event)).toBe('$ 1.500');
  });

  it('3 — COMBO_PRICE → "$ 2.500" (formatted price, no suffix)', () => {
    const event = makeEvent({
      discountType: SaleEventDiscountType.COMBO_PRICE,
      value: { toNumber: () => 2500 },
      bundle: { name: 'Promo Kit', price: { toNumber: () => 2500 } },
    });
    // @ts-expect-error partial mock
    expect(formatDiscountDisplay(event)).toBe('$ 2.500');
  });
});

// ─── getScopeLineText tests ───────────────────────────────────────────────────

describe('getScopeLineText', () => {
  it('4 — ALL_STORE → empty string', () => {
    const event = makeEvent({ scope: SaleEventScope.ALL_STORE, saleEventProducts: [] });
    // @ts-expect-error partial mock
    expect(getScopeLineText(event)).toBe('');
  });

  it('5 — SPECIFIC_PRODUCTS ≤ 3 → joined names', () => {
    const event = makeEvent({
      scope: SaleEventScope.SPECIFIC_PRODUCTS,
      saleEventProducts: [
        { product: { name: 'Cerveza' } },
        { product: { name: 'Papas' } },
      ],
    });
    // @ts-expect-error partial mock
    expect(getScopeLineText(event)).toBe('Cerveza + Papas');
  });

  it('6 — SPECIFIC_PRODUCTS > 3 → "En productos seleccionados"', () => {
    const event = makeEvent({
      scope: SaleEventScope.SPECIFIC_PRODUCTS,
      saleEventProducts: [
        { product: { name: 'A' } },
        { product: { name: 'B' } },
        { product: { name: 'C' } },
        { product: { name: 'D' } },
      ],
    });
    // @ts-expect-error partial mock
    expect(getScopeLineText(event)).toBe('En productos seleccionados');
  });

  it('7 — BUNDLE → bundle name (short enough, no truncation)', () => {
    const event = makeEvent({
      scope: SaleEventScope.BUNDLE,
      bundle: { name: 'Pack Verano', price: { toNumber: () => 1000 } },
    });
    // @ts-expect-error partial mock
    expect(getScopeLineText(event)).toBe('Pack Verano');
  });
});

// ─── truncateName tests ───────────────────────────────────────────────────────

describe('truncateName', () => {
  it('8 — names longer than 40 chars get ellipsis', () => {
    const longName = 'A'.repeat(41);
    expect(truncateName(longName)).toBe('A'.repeat(40) + '…');
  });

  it('9 — names ≤ 40 chars are unchanged', () => {
    const shortName = 'A'.repeat(40);
    expect(truncateName(shortName)).toBe(shortName);
  });
});
