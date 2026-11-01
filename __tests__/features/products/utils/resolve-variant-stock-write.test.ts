/**
 * resolveVariantStockWrite Tests
 *
 * What saving the product form does with the stock of each variant. The rule that protects the
 * stock: a variant that already has stock rows keeps them, whatever number the form sends.
 */

import { describe, it, expect } from 'bun:test';

import type { VariantStockWriteInput } from '@/features/products/types/variant-stock-write.types';
import { resolveVariantStockWrite } from '@/features/products/utils/resolve-variant-stock-write';

const existingWithStock: VariantStockWriteInput = {
  trackInventory: true,
  hasExplicitInventory: false,
  initialStock: undefined,
  isNewVariant: false,
  existingRowCount: 2,
};

describe('resolveVariantStockWrite', () => {
  it('keeps the rows of a variant that already has stock, even if the form sends its total', () => {
    // The simple product form starts with the total typed in: saving used to put all of it in the main branch
    expect(resolveVariantStockWrite({ ...existingWithStock, initialStock: 40 })).toBe('keep');
  });

  it('keeps the rows of a variant that already has stock when the form sends nothing', () => {
    expect(resolveVariantStockWrite(existingWithStock)).toBe('keep');
  });

  it('keeps a stock of zero too: an empty branch is still a row with its history', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, initialStock: 0 })).toBe('keep');
  });

  it('takes the typed number as the first load for a variant that has no rows yet', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, existingRowCount: 0, initialStock: 15 })).toBe('create-initial');
  });

  it('takes the typed number as the first load for a new variant', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, isNewVariant: true, existingRowCount: 0, initialStock: 15 })).toBe('create-initial');
  });

  it('restores the old rows of a new variant that reuses a sku when no number was typed', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, isNewVariant: true, existingRowCount: 0 })).toBe('restore-previous');
  });

  it('leaves a variant with no rows and no number as it is', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, existingRowCount: 0 })).toBe('keep');
  });

  it('removes the rows of a variant that no longer counts its stock', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, trackInventory: false, initialStock: 40 })).toBe('clear-rows');
  });

  it('sets the stock of each branch when the caller sends it', () => {
    expect(resolveVariantStockWrite({ ...existingWithStock, hasExplicitInventory: true })).toBe('set-explicit');
  });

  it('does not clear the rows when the form does not say anything about tracking', () => {
    // The simple product form does not send trackInventory for the variant
    expect(resolveVariantStockWrite({ ...existingWithStock, trackInventory: undefined, initialStock: 40 })).toBe('keep');
  });
});
