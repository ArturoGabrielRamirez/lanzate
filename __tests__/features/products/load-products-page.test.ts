/**
 * Products list paging (products)
 *
 * Covers: `parseProductQueryParams` validates `pageSize` against PAGE_SIZE_OPTIONS (never a bare
 * parseInt) and `loadProductsPage` clamps a stale `?page=N` to the last page, returning the EFFECTIVE
 * page so the footer does not say "page 99" over an empty state.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const allProducts = Array.from({ length: 12 }, (_, index) => ({ id: `p${index}`, name: `Producto ${index}` }));
const calls: Array<{ page: number; pageSize: number }> = [];
let total = allProducts.length;
let fails = false;

mock.module('@/features/products/actions/get-products.action', () => ({
  getProductsAction: async (filters: { page: number; pageSize: number }) => {
    calls.push({ page: filters.page, pageSize: filters.pageSize });
    if (fails) return { hasError: true, payload: undefined };
    const start = (filters.page - 1) * filters.pageSize;
    return {
      hasError: false,
      payload: {
        data: total === 0 ? [] : allProducts.slice(start, start + filters.pageSize),
        total,
        totalAll: total,
      },
    };
  },
}));

const { parseProductQueryParams } = await import('@/features/products/utils/params');
const { loadProductsPage } = await import('@/features/products/utils/load-products-page');

beforeEach(() => {
  calls.length = 0;
  total = allProducts.length;
  fails = false;
});

describe('parseProductQueryParams paging', () => {
  it('falls back to 10 on a size that is not an option (never reaches take)', () => {
    expect(parseProductQueryParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseProductQueryParams({ pageSize: '100000' }).pageSize).toBe(10);
    expect(parseProductQueryParams({ pageSize: 'abc' }).pageSize).toBe(10);
  });

  it('accepts an option and a valid page, and falls back to page 1 on a bad one', () => {
    expect(parseProductQueryParams({ page: '3', pageSize: '25' })).toMatchObject({ page: 3, pageSize: 25 });
    expect(parseProductQueryParams({ page: '0' }).page).toBe(1);
    expect(parseProductQueryParams({ page: '2abc' }).page).toBe(1);
  });
});

describe('loadProductsPage', () => {
  it('clamps a stale page past the end to the last one (12 products, 10 per page)', async () => {
    const loaded = await loadProductsPage('store-1', { page: '99' });

    expect(loaded.page).toBe(2);
    expect(loaded.payload?.data).toHaveLength(2);
    expect(calls.at(-1)?.page).toBe(2);
  });

  it('keeps an existing page as it is, with one read', async () => {
    const loaded = await loadProductsPage('store-1', { page: '1' });

    expect(loaded.page).toBe(1);
    expect(loaded.payload?.data).toHaveLength(10);
    expect(calls).toHaveLength(1);
  });

  it('keeps the asked page and the real empty state when there is no product at all', async () => {
    total = 0;
    const loaded = await loadProductsPage('store-1', { page: '99' });

    expect(loaded.page).toBe(99);
    expect(loaded.payload?.total).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it('reads with a valid page size of the URL and falls back to 10 otherwise', async () => {
    expect((await loadProductsPage('store-1', { pageSize: '25' })).pageSize).toBe(25);
    expect((await loadProductsPage('store-1', { pageSize: '5' })).pageSize).toBe(10);
    expect(calls.at(-1)?.pageSize).toBe(10);
  });

  it('returns a null payload when the products cannot be read', async () => {
    fails = true;
    expect((await loadProductsPage('store-1', {})).payload).toBeNull();
  });
});
