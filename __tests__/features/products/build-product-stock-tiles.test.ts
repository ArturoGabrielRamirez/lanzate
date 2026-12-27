/**
 * buildProductStockTiles
 *
 * The four tiles of the product details card (they used to be in the side card): total stock, low
 * stock, out of stock and the value of the stock at sale price.
 */

import { describe, expect, it } from 'bun:test';

import { formatCurrency } from '@/features/global/utils/format-currency';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_SUMMARY_MESSAGES } from '@/features/products/constants';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';
import { buildProductStockTiles } from '@/features/products/utils/build-product-stock-tiles';

const t = (key: string) => key;

const variant = (overrides: Record<string, unknown> = {}) => ({ price: 100, totalStock: 10, isStockTracked: true, ...overrides });

function makeProduct(overrides: Record<string, unknown> = {}): AdminProductDetail {
  return {
    totalStock: 30,
    hasTrackedStock: true,
    lowStockVariantCount: 1,
    outOfStockVariantCount: 2,
    variants: [variant({ price: 100, totalStock: 10 }), variant({ price: 50, totalStock: 20 })],
    ...overrides,
  } as unknown as AdminProductDetail;
}

describe('buildProductStockTiles', () => {
  it('shows total stock, low stock, out of stock and the value of the stock, in that order', () => {
    const tiles = buildProductStockTiles(makeProduct(), t);
    expect(tiles.map((tile) => tile.label)).toEqual([
      PRODUCT_SUMMARY_MESSAGES.TILE_TOTAL_STOCK,
      PRODUCT_SUMMARY_MESSAGES.TILE_LOW_STOCK,
      PRODUCT_SUMMARY_MESSAGES.TILE_NO_STOCK,
      PRODUCT_SUMMARY_MESSAGES.TILE_STOCK_VALUE,
    ]);
    expect(tiles.map((tile) => tile.value)).toEqual([30, 1, 2, formatCurrency(2000).replace(',00', '')]);
  });

  it('the value of the stock is price times units of every variant that counts its stock', () => {
    const product = makeProduct({
      variants: [variant({ price: 100, totalStock: 10 }), variant({ price: 999, totalStock: 50, isStockTracked: false })],
    });
    expect(buildProductStockTiles(product, t)[3].value).toBe(formatCurrency(1000).replace(',00', ''));
  });

  it('orange, amber and red when each one has more than 0', () => {
    const tiles = buildProductStockTiles(makeProduct(), t);
    expect(tiles.slice(0, 3).map((tile) => tile.tone)).toEqual(['primary', 'warning', 'destructive']);
    expect(tiles.some((tile) => tile.dimmed)).toBe(false);
  });

  it('low and out of stock are muted at 0 (no tone, dimmed)', () => {
    const [, low, out] = buildProductStockTiles(makeProduct({ lowStockVariantCount: 0, outOfStockVariantCount: 0 }), t);
    expect([low.tone, low.dimmed]).toEqual([undefined, true]);
    expect([out.tone, out.dimmed]).toEqual([undefined, true]);
  });

  it('total stock has no tone when there is none to count', () => {
    const [total] = buildProductStockTiles(makeProduct({ totalStock: 0 }), t);
    expect(total.tone).toBeUndefined();
  });

  it('a product that counts no stock shows "unlimited" and no value for the stock', () => {
    const tiles = buildProductStockTiles(
      makeProduct({ hasTrackedStock: false, variants: [variant({ isStockTracked: false })] }),
      t,
    );
    expect(tiles[0].value).toBe(INVENTORY_STATUS_MESSAGES.UNLIMITED);
    expect(tiles[3].value).toBe('—');
  });

  it('a product without variants has a value of 0', () => {
    const tiles = buildProductStockTiles(makeProduct({ variants: [], totalStock: 0 }), t);
    expect(tiles[3].value).toBe(formatCurrency(0).replace(',00', ''));
  });
});
