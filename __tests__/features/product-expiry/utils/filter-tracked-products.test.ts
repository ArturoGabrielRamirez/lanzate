/**
 * filterTrackedProducts / getTrackedProductBranches (tracked list of the batches page)
 *
 * Covers:
 * - search by product name, ignoring case and surrounding spaces
 * - lot status and branch: keep a product when one of its lots matches, show only those
 *   lots, recompute the lot count and the worst status, narrow the stock gaps to the branch,
 *   and drop products without a matching lot
 * - sort by name descending and by nearest expiry (products without lots last); the
 *   default keeps the server's order
 * - the branch list is the distinct branches of the loaded lots, by name
 */

import { describe, expect, it } from 'bun:test';

import type { TrackedBatchSubRow, TrackedProductRow } from '@/features/product-expiry/types';
import {
  filterTrackedProducts,
  getTrackedProductBranches,
} from '@/features/product-expiry/utils/filter-tracked-products';

function batch(overrides: Partial<TrackedBatchSubRow>): TrackedBatchSubRow {
  return {
    id: 'b',
    branchId: 'north',
    branchName: 'Norte',
    expiryStatus: 'OK',
    expiryDate: new Date('2026-12-31'),
    ...overrides,
  } as TrackedBatchSubRow;
}

function product(overrides: Partial<TrackedProductRow>): TrackedProductRow {
  const batches = overrides.batches ?? [];
  return {
    id: 'p',
    name: 'Producto',
    status: 'ACTIVE',
    variants: [],
    activeBatchCount: batches.length,
    worstStatus: 'OK',
    expiryAlertDaysOverride: null,
    stockGaps: [],
    ...overrides,
    batches,
  } as TrackedProductRow;
}

const milk = product({
  id: 'milk',
  name: 'Leche',
  worstStatus: 'EXPIRED',
  batches: [
    batch({ id: 'm1', expiryStatus: 'EXPIRED', expiryDate: new Date('2026-11-01'), branchId: 'north', branchName: 'Norte' }),
    batch({ id: 'm2', expiryStatus: 'OK', expiryDate: new Date('2027-03-01'), branchId: 'south', branchName: 'Sur' }),
  ],
  stockGaps: [
    { productId: 'milk', variantId: 'v', branchId: 'north', branchName: 'Norte', stock: 5, lots: 3, variantLabel: null },
    { productId: 'milk', variantId: 'v', branchId: 'south', branchName: 'Sur', stock: 2, lots: 0, variantLabel: null },
  ],
});
const yogurt = product({
  id: 'yogurt',
  name: 'Yogur',
  worstStatus: 'NEAR_EXPIRY',
  batches: [batch({ id: 'y1', expiryStatus: 'NEAR_EXPIRY', expiryDate: new Date('2026-11-25'), branchId: 'south', branchName: 'Sur' })],
});
const cheese = product({ id: 'cheese', name: 'Queso', batches: [] });
const all = [milk, yogurt, cheese];

describe('filterTrackedProducts', () => {
  it('returns the same list with no filters', () => {
    expect(filterTrackedProducts(all, {})).toEqual(all);
  });

  it('searches by name ignoring case and spaces', () => {
    expect(filterTrackedProducts(all, { search: '  YOG ' }).map((p) => p.id)).toEqual(['yogurt']);
  });

  it('keeps only the lots with the status and recomputes the count and worst status', () => {
    const result = filterTrackedProducts(all, { status: 'OK' });
    expect(result.map((p) => p.id)).toEqual(['milk']);
    expect(result[0].batches.map((b) => b.id)).toEqual(['m2']);
    expect(result[0].activeBatchCount).toBe(1);
    expect(result[0].worstStatus).toBe('OK');
  });

  it('narrows lots and stock gaps to the branch and drops products without lots there', () => {
    const result = filterTrackedProducts(all, { branchId: 'north' });
    expect(result.map((p) => p.id)).toEqual(['milk']);
    expect(result[0].batches.map((b) => b.id)).toEqual(['m1']);
    expect(result[0].stockGaps.map((g) => g.branchId)).toEqual(['north']);
  });

  it('combines status and branch', () => {
    expect(filterTrackedProducts(all, { status: 'NEAR_EXPIRY', branchId: 'south' }).map((p) => p.id)).toEqual(['yogurt']);
    expect(filterTrackedProducts(all, { status: 'EXPIRED', branchId: 'south' })).toEqual([]);
  });

  it('sorts by name descending and by nearest expiry, products without lots last', () => {
    expect(filterTrackedProducts(all, { sort: 'name-desc' }).map((p) => p.id)).toEqual(['yogurt', 'cheese', 'milk']);
    expect(filterTrackedProducts(all, { sort: 'expiry-asc' }).map((p) => p.id)).toEqual(['milk', 'yogurt', 'cheese']);
  });
});

describe('getTrackedProductBranches', () => {
  it('lists the distinct branches of the lots by name', () => {
    expect(getTrackedProductBranches(all)).toEqual([
      { id: 'north', name: 'Norte' },
      { id: 'south', name: 'Sur' },
    ]);
  });
});
