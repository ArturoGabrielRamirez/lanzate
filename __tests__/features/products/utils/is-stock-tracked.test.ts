/**
 * isStockTracked Tests
 *
 * The one rule for "does this variant count its stock", shared by the lists, the detail, the
 * point of sale and the sale itself.
 */

import { describe, it, expect } from 'bun:test';

import { isStockTracked } from '@/features/products/utils/is-stock-tracked';

describe('isStockTracked', () => {
  it('is tracked when the product and the variant both track inventory', () => {
    expect(isStockTracked({ productTrackInventory: true, variantTrackInventory: true })).toBe(true);
  });

  it('is unlimited when the product does not track inventory', () => {
    expect(isStockTracked({ productTrackInventory: false, variantTrackInventory: true })).toBe(false);
  });

  it('is unlimited when the variant does not track inventory', () => {
    expect(isStockTracked({ productTrackInventory: true, variantTrackInventory: false })).toBe(false);
  });

  it('is unlimited when neither tracks inventory', () => {
    expect(isStockTracked({ productTrackInventory: false, variantTrackInventory: false })).toBe(false);
  });
});
