/**
 * Server-side filters and paging of the two lists of products/expiry
 *
 * Tracked list (`getProductsWithExpiryTrackingService`): the service reads every tracked product,
 * works out the branch options and the expired / about-to-expire counts (number of active lots by
 * status) BEFORE filtering, then filters, sorts and returns one page with the filtered total.
 *
 * Untracked list (`getProductsWithoutExpiryTrackingService`): pages in the query (skip / take) and
 * counts with the same search.
 *
 * The data functions are mocked with in-memory rows (no database).
 */

import { describe, expect, it, mock } from 'bun:test';

import type { ExpiryStatus, TrackedProductRow, UntrackedProductRow } from '@/features/product-expiry/types';

function lot(productId: string, index: number, status: ExpiryStatus, branchId = 'branch-1', branchName = 'Centro') {
  return {
    id: `${productId}-lot-${index}`,
    productId,
    branchId,
    branchName,
    expiryStatus: status,
    expiryDate: new Date(Date.UTC(2026, 11, 1 + index)),
  };
}

function trackedProduct(index: number, statuses: ExpiryStatus[], branch?: { id: string; name: string }): TrackedProductRow {
  const id = `p${String(index).padStart(2, '0')}`;
  const batches = statuses.map((status, lotIndex) => lot(id, lotIndex, status, branch?.id, branch?.name));
  return {
    id,
    name: `Producto ${String(index).padStart(2, '0')}`,
    status: 'ACTIVE',
    variants: [],
    activeBatchCount: batches.length,
    worstStatus: statuses.includes('EXPIRED') ? 'EXPIRED' : statuses.includes('NEAR_EXPIRY') ? 'NEAR_EXPIRY' : 'OK',
    batches: batches as unknown as TrackedProductRow['batches'],
    expiryAlertDaysOverride: null,
    stockGaps: [],
  };
}

// 12 products: p01 has one expired lot, p02 one expired and one about to expire, p03 one about to
// expire in the "Norte" branch, the rest one fine lot each
const TRACKED: TrackedProductRow[] = Array.from({ length: 12 }, (_, i) => {
  const index = i + 1;
  if (index === 1) return trackedProduct(index, ['EXPIRED']);
  if (index === 2) return trackedProduct(index, ['EXPIRED', 'NEAR_EXPIRY']);
  if (index === 3) return trackedProduct(index, ['NEAR_EXPIRY'], { id: 'branch-2', name: 'Norte' });
  return trackedProduct(index, ['OK']);
});

const UNTRACKED: UntrackedProductRow[] = Array.from({ length: 12 }, (_, i) => ({
  id: `u${i + 1}`,
  name: i < 3 ? `Leche ${i + 1}` : `Arroz ${String(i + 1).padStart(2, '0')}`,
  status: 'ACTIVE',
}));

const matches = (search?: string) => (product: UntrackedProductRow) =>
  !search || product.name.toLowerCase().includes(search.toLowerCase());

mock.module('@/features/product-expiry/data/get-products-with-expiry-tracking.data', () => ({
  getProductsWithExpiryTrackingData: async () => TRACKED,
}));
mock.module('@/features/product-expiry/data/get-products-without-expiry-tracking.data', () => ({
  getProductsWithoutExpiryTrackingData: async (_storeId: string, search?: string, paging?: { skip: number; take: number }) => {
    const rows = UNTRACKED.filter(matches(search));
    return paging ? rows.slice(paging.skip, paging.skip + paging.take) : rows;
  },
}));
mock.module('@/features/product-expiry/data/count-products-without-expiry-tracking.data', () => ({
  countProductsWithoutExpiryTrackingData: async (_storeId: string, search?: string) => UNTRACKED.filter(matches(search)).length,
}));

const { getProductsWithExpiryTrackingService } = await import(
  '@/features/product-expiry/services/get-products-with-expiry-tracking.service'
);
const { getProductsWithoutExpiryTrackingService } = await import(
  '@/features/product-expiry/services/get-products-without-expiry-tracking.service'
);

const QUERY = { search: '', status: '', branchId: '', sort: 'name-asc' as const, page: 1, pageSize: 10 };

describe('tracked list: filters and paging on the server', () => {
  it('returns the first 10 of 12 with the total', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', QUERY);

    expect(result.products).toHaveLength(10);
    expect(result.total).toBe(12);
    expect(result.page).toBe(1);
    expect(result.trackedCount).toBe(12);
  });

  it('counts the active lots by status over the whole list', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', QUERY);

    expect(result.summary).toEqual({ expiredCount: 2, nearExpiryCount: 2 });
  });

  it('filters by status before paging: the total is the filtered one, the summary and the branches stay global', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', { ...QUERY, status: 'EXPIRED' });

    expect(result.products.map((product) => product.id)).toEqual(['p01', 'p02']);
    expect(result.total).toBe(2);
    expect(result.summary.expiredCount).toBe(2);
    expect(result.summary.nearExpiryCount).toBe(2);
    expect(result.branches).toEqual([
      { id: 'branch-1', name: 'Centro' },
      { id: 'branch-2', name: 'Norte' },
    ]);
    expect(result.trackedCount).toBe(12);
  });

  it('does not shrink the branch options when filtering by branch', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', { ...QUERY, branchId: 'branch-2' });

    expect(result.products.map((product) => product.id)).toEqual(['p03']);
    expect(result.branches).toHaveLength(2);
  });

  it('ignores a branch no lot has any more', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', { ...QUERY, branchId: 'gone' });

    expect(result.total).toBe(12);
  });

  it('searches and sorts before paging', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', { ...QUERY, search: 'producto 1', sort: 'name-desc' });

    expect(result.products.map((product) => product.id)).toEqual(['p12', 'p11', 'p10']);
    expect(result.total).toBe(3);
  });

  it('clamps a page past the last one to the last', async () => {
    const result = await getProductsWithExpiryTrackingService('store-1', { ...QUERY, page: 9 });

    expect(result.page).toBe(2);
    expect(result.products.map((product) => product.id)).toEqual(['p11', 'p12']);
  });
});

describe('untracked list: paging in the query', () => {
  it('returns the second page of 12 (2 rows) with the total', async () => {
    const result = await getProductsWithoutExpiryTrackingService('store-1', undefined, 2, 10);

    expect(result.products).toHaveLength(2);
    expect(result.total).toBe(12);
    expect(result.page).toBe(2);
  });

  it('counts with the same search', async () => {
    const result = await getProductsWithoutExpiryTrackingService('store-1', 'lec', 1, 10);

    expect(result.products.map((product) => product.name)).toEqual(['Leche 1', 'Leche 2', 'Leche 3']);
    expect(result.total).toBe(3);
  });

  it('clamps a page past the last one to the last', async () => {
    const result = await getProductsWithoutExpiryTrackingService('store-1', 'lec', 4, 10);

    expect(result.page).toBe(1);
    expect(result.products).toHaveLength(3);
  });
});
