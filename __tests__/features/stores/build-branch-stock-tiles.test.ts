/**
 * buildBranchStockTiles
 *
 * The three tiles of the branch details card: products with stock (orange when there are any),
 * low stock (amber when there are any) and out of stock (red when there are any). Low and out of
 * stock are muted at 0.
 */

import { describe, expect, it } from 'bun:test';

import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';
import { buildBranchStockTiles } from '@/features/stores/utils/build-branch-stock-tiles';

const t = (key: string) => key;

const summary = (overrides: Partial<BranchStockSummaryData> = {}): BranchStockSummaryData => ({
  totalUnits: 100,
  distinctProducts: 7,
  lowStockItems: 4,
  outOfStockItems: 2,
  ...overrides,
});

describe('buildBranchStockTiles', () => {
  it('shows products with stock, low stock and out of stock, in that order', () => {
    const tiles = buildBranchStockTiles(summary(), t);
    expect(tiles.map((tile) => [tile.label, tile.value])).toEqual([
      ['detail.stockSummary.distinctProducts', 7],
      ['detail.stockSummary.lowStockItems', 4],
      ['detail.stockSummary.outOfStockItems', 2],
    ]);
  });

  it('orange, amber and red when each one has more than 0', () => {
    const tiles = buildBranchStockTiles(summary(), t);
    expect(tiles.map((tile) => tile.tone)).toEqual(['primary', 'warning', 'destructive']);
    expect(tiles.some((tile) => tile.dimmed)).toBe(false);
  });

  it('low and out of stock are muted at 0 (no tone, dimmed)', () => {
    const [, low, out] = buildBranchStockTiles(summary({ lowStockItems: 0, outOfStockItems: 0 }), t);
    expect([low.tone, low.dimmed]).toEqual([undefined, true]);
    expect([out.tone, out.dimmed]).toEqual([undefined, true]);
  });

  it('the first tile has no tone when the branch has no products', () => {
    const [products] = buildBranchStockTiles(summary({ distinctProducts: 0 }), t);
    expect(products.tone).toBeUndefined();
    expect(products.dimmed).toBeUndefined();
  });
});
