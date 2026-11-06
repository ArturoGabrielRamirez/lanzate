/**
 * toStockAdjustVariant Tests
 *
 * Adapts a variant of the products list to what the stock pencil takes: whether its stock is
 * counted (product AND variant), whether the product tracks expiry, and the stock per branch, from
 * which the rows that do not say which branch they are (or their threshold) are left out.
 */

import { describe, it, expect } from 'bun:test';

import { toStockAdjustVariant } from '@/features/products/utils/to-stock-adjust-variant';

const variant = {
  id: 'v1',
  sku: 'SKU-1',
  trackInventory: true,
  inventory: [{ branchId: 'b1', branchName: 'Principal', quantity: 5, lowStockThreshold: 10, branchDeletedAt: null }],
} as never;

describe('toStockAdjustVariant', () => {
  it('takes the stock per branch with its id and threshold', () => {
    const adapted = toStockAdjustVariant({ trackInventory: true, tracksExpiry: false }, variant);

    expect(adapted).toEqual({
      id: 'v1',
      sku: 'SKU-1',
      isStockTracked: true,
      tracksExpiry: false,
      inventory: [{ branchId: 'b1', branchName: 'Principal', quantity: 5, lowStockThreshold: 10 }],
    });
  });

  it('is unlimited when the product does not track inventory, even if the variant does', () => {
    expect(toStockAdjustVariant({ trackInventory: false, tracksExpiry: false }, variant).isStockTracked).toBe(false);
  });

  it('carries that the product tracks expiry, so the pencil leads to the batches', () => {
    expect(toStockAdjustVariant({ trackInventory: true, tracksExpiry: true }, variant).tracksExpiry).toBe(true);
  });

  it('leaves out the rows that do not say which branch they are', () => {
    const byHand = {
      ...(variant as object),
      inventory: [
        { branchName: 'Sin id', quantity: 3, branchDeletedAt: null },
        { branchId: 'b2', branchName: 'Centro', quantity: 4, lowStockThreshold: 10, branchDeletedAt: null },
      ],
    } as never;

    expect(toStockAdjustVariant({ trackInventory: true, tracksExpiry: false }, byHand).inventory).toEqual([
      { branchId: 'b2', branchName: 'Centro', quantity: 4, lowStockThreshold: 10 },
    ]);
  });
});
