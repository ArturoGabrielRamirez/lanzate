/**
 * isPosVariantOutOfStock Tests
 *
 * The POS refuses a variant for lack of stock only when it tracks stock, none is sellable, and the number comes from
 * the server. Stock saved on the device (`isStockFromSaved`) never refuses.
 */

import { describe, expect, it } from 'bun:test';

import { isPosVariantOutOfStock } from '@/features/sales/utils/is-pos-variant-out-of-stock';

describe('isPosVariantOutOfStock', () => {
  it('server stock 0 on a tracked variant: out of stock', () => {
    expect(isPosVariantOutOfStock({ trackInventory: true, totalStock: 0 })).toBe(true);
    expect(isPosVariantOutOfStock({ trackInventory: true, totalStock: -2 })).toBe(true);
    expect(isPosVariantOutOfStock({ trackInventory: true, totalStock: 0, isStockFromSaved: false })).toBe(true);
  });

  it('server stock above 0, or a variant that does not track stock: available', () => {
    expect(isPosVariantOutOfStock({ trackInventory: true, totalStock: 1 })).toBe(false);
    expect(isPosVariantOutOfStock({ trackInventory: false, totalStock: 0 })).toBe(false);
  });

  it('saved stock NEVER refuses, even at 0 or negative', () => {
    expect(isPosVariantOutOfStock({ trackInventory: true, totalStock: 0, isStockFromSaved: true })).toBe(false);
    expect(isPosVariantOutOfStock({ trackInventory: true, totalStock: -5, isStockFromSaved: true })).toBe(false);
  });
});
