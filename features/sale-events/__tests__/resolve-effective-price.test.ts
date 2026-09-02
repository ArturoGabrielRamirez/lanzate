/**
 * Unit tests for resolveEffectivePrice service.
 *
 * Tests all 6 critical pricing behaviors:
 * 1. allowPromotions=false → null
 * 2. PERCENTAGE event → correct price
 * 3. FIXED_PRICE event → value as price
 * 4. Best Deal Wins when two events overlap
 * 5. COMBO_PRICE without cartProductIds → null (storefront context)
 * 6. COMBO_PRICE with full bundle in cart → correct price
 *
 * Prisma is mocked via vi.mock so no real DB connection is required.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ─── Mock @/features/core (prisma) ───────────────────────────────────────────

const mockFindUnique = vi.fn();
const mockFindMany = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    productVariant: { findUnique: (...args: unknown[]) => mockFindUnique(...args) },
    saleEvent: { findMany: (...args: unknown[]) => mockFindMany(...args) },
  },
}));

// ─── Import after mock ────────────────────────────────────────────────────────

import { resolveEffectivePrice } from '@/features/sale-events/services/resolve-effective-price.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const VARIANT_ID = 'variant-001';
const STORE_ID = 'store-001';
const PRODUCT_ID = 'product-001';

function makeVariant(allowPromotions: boolean, price: number) {
  return {
    price: new Prisma.Decimal(price),
    product: { id: PRODUCT_ID, allowPromotions },
  };
}

function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

function makeEvent(overrides: {
  name?: string;
  discountType: string;
  value: number;
  scope: string;
  saleEventProducts?: { productId: string }[];
  bundle?: { items: { productId: string }[] } | null;
}) {
  return {
    id: `event-${Math.random()}`,
    name: overrides.name ?? 'Test Event',
    discountType: overrides.discountType,
    value: new Prisma.Decimal(overrides.value),
    scope: overrides.scope,
    status: 'ACTIVE',
    startAt: daysFromNow(-1),
    endAt: daysFromNow(1),
    storeId: STORE_ID,
    saleEventProducts: overrides.saleEventProducts ?? [],
    bundle: overrides.bundle ?? null,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('resolveEffectivePrice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1 — Product with allowPromotions=false → returns null', async () => {
    mockFindUnique.mockResolvedValue(makeVariant(false, 100));
    mockFindMany.mockResolvedValue([]);

    const result = await resolveEffectivePrice(VARIANT_ID, STORE_ID);

    expect(result).toBeNull();
    // Should not fetch events since allowPromotions=false exits early
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it('2 — Single PERCENTAGE event (10% off $100 variant) → effectivePrice: 90', async () => {
    mockFindUnique.mockResolvedValue(makeVariant(true, 100));
    mockFindMany.mockResolvedValue([
      makeEvent({ discountType: 'PERCENTAGE', value: 10, scope: 'ALL_STORE' }),
    ]);

    const result = await resolveEffectivePrice(VARIANT_ID, STORE_ID);

    expect(result).not.toBeNull();
    expect(result!.effectivePrice).toBe(90);
  });

  it('3 — Single FIXED_PRICE event → returns value as effectivePrice', async () => {
    mockFindUnique.mockResolvedValue(makeVariant(true, 100));
    mockFindMany.mockResolvedValue([
      makeEvent({ discountType: 'FIXED_PRICE', value: 75, scope: 'ALL_STORE' }),
    ]);

    const result = await resolveEffectivePrice(VARIANT_ID, STORE_ID);

    expect(result).not.toBeNull();
    expect(result!.effectivePrice).toBe(75);
  });

  it('4 — Two overlapping events → returns event with lowest effectivePrice (Best Deal Wins)', async () => {
    mockFindUnique.mockResolvedValue(makeVariant(true, 100));
    mockFindMany.mockResolvedValue([
      makeEvent({ name: 'Promo A', discountType: 'PERCENTAGE', value: 10, scope: 'ALL_STORE' }), // $90
      makeEvent({ name: 'Promo B', discountType: 'FIXED_PRICE', value: 80, scope: 'ALL_STORE' }), // $80
    ]);

    const result = await resolveEffectivePrice(VARIANT_ID, STORE_ID);

    expect(result).not.toBeNull();
    expect(result!.effectivePrice).toBe(80);
    expect(result!.eventName).toBe('Promo B');
  });

  it('5 — COMBO_PRICE event without cartProductIds → returns null (storefront context)', async () => {
    mockFindUnique.mockResolvedValue(makeVariant(true, 100));
    mockFindMany.mockResolvedValue([
      makeEvent({
        discountType: 'COMBO_PRICE',
        value: 50,
        scope: 'BUNDLE',
        bundle: { items: [{ productId: PRODUCT_ID }, { productId: 'product-002' }] },
      }),
    ]);

    // No cartProductIds passed (storefront context)
    const result = await resolveEffectivePrice(VARIANT_ID, STORE_ID, undefined);

    expect(result).toBeNull();
  });

  it('6 — COMBO_PRICE event with all bundle products in cart → returns effectivePrice', async () => {
    mockFindUnique.mockResolvedValue(makeVariant(true, 100));
    mockFindMany.mockResolvedValue([
      makeEvent({
        name: 'Bundle Deal',
        discountType: 'COMBO_PRICE',
        value: 50,
        scope: 'BUNDLE',
        bundle: { items: [{ productId: PRODUCT_ID }, { productId: 'product-002' }] },
      }),
    ]);

    // POS context: cart contains both bundle products
    const result = await resolveEffectivePrice(VARIANT_ID, STORE_ID, [PRODUCT_ID, 'product-002']);

    expect(result).not.toBeNull();
    expect(result!.effectivePrice).toBe(50);
    expect(result!.eventName).toBe('Bundle Deal');
  });
});
