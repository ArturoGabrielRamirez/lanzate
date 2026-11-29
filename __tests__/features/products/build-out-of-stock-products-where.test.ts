/**
 * buildOutOfStockProductsWhere: the criterion of the products banner, without a database.
 * Same as the row's "Sin stock": ACTIVE, not deleted, tracked, a live tracked variant, and none
 * of them with stock in a live branch (units in closed branches do not count).
 */
import { describe, expect, it } from 'bun:test';

import { buildOutOfStockProductsWhere } from '@/features/products/utils/build-out-of-stock-products-where';

describe('buildOutOfStockProductsWhere', () => {
  const where = buildOutOfStockProductsWhere('s1') as unknown as {
    storeId: string;
    status: string;
    deletedAt: null;
    trackInventory: boolean;
    variants: { some: unknown; none: unknown };
  };

  it('scopes to active, live, stock-tracking products of the store', () => {
    expect(where.storeId).toBe('s1');
    expect(where.status).toBe('ACTIVE');
    expect(where.deletedAt).toBeNull();
    expect(where.trackInventory).toBe(true);
  });

  it('needs at least one live variant that counts its stock', () => {
    expect(where.variants.some).toEqual({ deletedAt: null, trackInventory: true });
  });

  it('excludes products with a live tracked variant that has stock in a live branch', () => {
    expect(where.variants.none).toEqual({
      deletedAt: null,
      trackInventory: true,
      inventory: { some: { quantity: { gt: 0 }, branch: { deletedAt: null } } },
    });
  });
});
