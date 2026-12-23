/**
 * buildBranchInventory
 *
 * The "Stock" section of the branch details card: up to 5 products it lists them (like the stock
 * table of a variant); with more it does not name them one by one and summarizes the state of the
 * branch in a few rows.
 */

import { describe, expect, it } from 'bun:test';

import { BRANCH_INVENTORY_TABLE_MAX_PRODUCTS } from '@/features/stores/constants';
import type { BranchStockSummaryData, BranchTopProductItem } from '@/features/stores/types/branch-detail.types';
import { buildBranchInventory } from '@/features/stores/utils/build-branch-inventory';

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const product = (overrides: Partial<BranchTopProductItem> = {}): BranchTopProductItem => ({
  productId: 'p1',
  name: 'Remera básica',
  brand: null,
  status: 'ACTIVE',
  imageUrl: null,
  variantCount: 1,
  totalStock: 320,
  hasLowStock: false,
  hasOutOfStock: false,
  ...overrides,
});

const summary = (overrides: Partial<BranchStockSummaryData> = {}): BranchStockSummaryData => ({
  totalUnits: 1240,
  distinctProducts: 3,
  lowStockItems: 0,
  outOfStockItems: 0,
  ...overrides,
});

describe('buildBranchInventory: up to 5 products', () => {
  it('lists the products as rows, in the order received', () => {
    const view = buildBranchInventory(
      summary({ distinctProducts: 2 }),
      [product({ productId: 'a', name: 'Remera', totalStock: 30 }), product({ productId: 'b', name: 'Taza', totalStock: 8 })],
      t,
    );
    expect(view.mode).toBe('table');
    if (view.mode !== 'table') return;
    expect(view.rows.map((r) => [r.productId, r.name, r.units])).toEqual([
      ['a', 'Remera', 30],
      ['b', 'Taza', 8],
    ]);
  });

  it('marks each product as in stock, low or out of stock', () => {
    const view = buildBranchInventory(
      summary({ distinctProducts: 3 }),
      [
        product({ productId: 'a' }),
        product({ productId: 'b', hasLowStock: true, totalStock: 4 }),
        product({ productId: 'c', totalStock: 0, hasOutOfStock: true }),
      ],
      t,
    );
    if (view.mode !== 'table') throw new Error('expected a table');
    expect(view.rows.map((r) => r.status)).toEqual(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']);
  });

  it(`still lists them with exactly ${BRANCH_INVENTORY_TABLE_MAX_PRODUCTS} products`, () => {
    const view = buildBranchInventory(summary({ distinctProducts: BRANCH_INVENTORY_TABLE_MAX_PRODUCTS }), [], t);
    expect(view.mode).toBe('table');
  });

  it('a branch with no products is an empty table', () => {
    const view = buildBranchInventory(summary({ distinctProducts: 0, totalUnits: 0 }), [], t);
    expect(view).toEqual({ mode: 'table', rows: [] });
  });
});

describe('buildBranchInventory: more than 5 products', () => {
  const many = summary({ distinctProducts: BRANCH_INVENTORY_TABLE_MAX_PRODUCTS + 1 });

  it('summarizes instead of listing', () => {
    const view = buildBranchInventory(many, [product()], t);
    expect(view.mode).toBe('summary');
  });

  it('shows the total units and the product with the most stock', () => {
    const view = buildBranchInventory(many, [product({ name: 'Remera básica', totalStock: 320 })], t);
    if (view.mode !== 'summary') throw new Error('expected a summary');
    expect(view.items.map((i) => i.key)).toEqual(['totalUnits', 'topProduct', 'stockState']);
    expect(view.items[0].value).toBe(`${(1240).toLocaleString('es-AR')} u.`);
    expect(view.items[1].value).toBe('Remera básica · 320 u.');
  });

  it('says everything is fine, muted, when nothing is low or out', () => {
    const view = buildBranchInventory(many, [product()], t);
    if (view.mode !== 'summary') throw new Error('expected a summary');
    const state = view.items.find((i) => i.key === 'stockState');
    expect(state?.value).toBe('detail.inventory.allGood');
    expect(state?.muted).toBe(true);
  });

  it('counts the products that need restocking (low plus out of stock)', () => {
    const view = buildBranchInventory({ ...many, lowStockItems: 3, outOfStockItems: 2 }, [product()], t);
    if (view.mode !== 'summary') throw new Error('expected a summary');
    const state = view.items.find((i) => i.key === 'stockState');
    expect(state?.value).toBe('detail.inventory.needsRestock:{"count":5}');
    expect(state?.muted).toBeUndefined();
  });

  it('leaves out the top product when there is none to name', () => {
    const view = buildBranchInventory(many, [], t);
    if (view.mode !== 'summary') throw new Error('expected a summary');
    expect(view.items.map((i) => i.key)).toEqual(['totalUnits', 'stockState']);
  });
});
