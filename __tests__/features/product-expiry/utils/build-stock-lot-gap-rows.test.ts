/**
 * buildStockLotGapRows
 *
 * Label of the variant of each gap: null for a product with a single variant, the attribute
 * values joined otherwise. Pure, no database.
 */

import { describe, expect, it } from 'bun:test';

import type { StockLotGap } from '@/features/product-expiry/types';
import { buildStockLotGapRows } from '@/features/product-expiry/utils/build-stock-lot-gap-rows';
import type { GapRowVariant } from '@/features/product-expiry/utils/build-stock-lot-gap-rows';

function gap(variantId: string, overrides: Partial<StockLotGap> = {}): StockLotGap {
  return { productId: 'p1', variantId, branchId: 'b1', branchName: 'Principal', stock: 5, lots: 0, ...overrides };
}

function variant(id: string, sku: string, values: [string, string][] = []): GapRowVariant {
  return {
    id,
    sku,
    attributeValues: values.map(([attribute, value]) => ({ attributeValue: { value, attribute: { name: attribute } } })),
  };
}

describe('buildStockLotGapRows', () => {
  it('has a null label when the product has a single variant', () => {
    const rows = buildStockLotGapRows([gap('v1')], [variant('v1', 'REM-1', [['Talle', 'M']])]);
    expect(rows).toHaveLength(1);
    expect(rows[0].variantLabel).toBeNull();
  });

  it('labels each gap by the attribute values when there are several variants', () => {
    const variants = [
      variant('v1', 'REM-M', [
        ['Talle', 'M'],
        ['Color', 'Rojo'],
      ]),
      variant('v2', 'REM-L', [['Talle', 'L']]),
    ];
    const rows = buildStockLotGapRows([gap('v1'), gap('v2', { stock: 10 })], variants);
    expect(rows.map((row) => row.variantLabel)).toEqual(['M / Rojo', 'L']);
  });

  it('falls back to a SKU-based label for a variant without attributes (several variants)', () => {
    const variants = [variant('v1', 'REM-1'), variant('v2', 'REM-2', [['Talle', 'L']])];
    const rows = buildStockLotGapRows([gap('v1')], variants);
    expect(rows[0].variantLabel).toBeTruthy();
    expect(rows[0].variantLabel).toContain('REM-1');
  });

  it('has a null label when the variant of the gap is not in the list', () => {
    const variants = [variant('v1', 'A', [['Talle', 'M']]), variant('v2', 'B', [['Talle', 'L']])];
    const rows = buildStockLotGapRows([gap('v-gone')], variants);
    expect(rows[0].variantLabel).toBeNull();
  });

  it('has a null label with no variants at all', () => {
    expect(buildStockLotGapRows([gap('v1')], [])[0].variantLabel).toBeNull();
  });

  it('keeps every field of the gap and keeps the order', () => {
    const variants = [variant('v1', 'A', [['Talle', 'M']]), variant('v2', 'B', [['Talle', 'L']])];
    const gaps = [gap('v2', { stock: 7, lots: 2, branchId: 'b9', branchName: 'Norte' }), gap('v1')];
    const rows = buildStockLotGapRows(gaps, variants);
    expect(rows[0]).toEqual({ ...gaps[0], variantLabel: 'L' });
    expect(rows[1]).toEqual({ ...gaps[1], variantLabel: 'M' });
  });

  it('returns an empty list for no gaps', () => {
    expect(buildStockLotGapRows([], [variant('v1', 'A')])).toEqual([]);
  });
});
