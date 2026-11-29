/**
 * Branches list paging (operations/branches)
 *
 * Covers: `parseBranchQueryParams` validates `pageSize` against PAGE_SIZE_OPTIONS (never a bare
 * parseInt) and `loadBranchesPage` clamps a stale `?page=N` to the last page, returning the EFFECTIVE
 * page so the footer does not say "page 99" over an empty state.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const allBranches = Array.from({ length: 12 }, (_, index) => ({ id: `b${index}`, name: `Sucursal ${index}` }));
const calls: Array<{ page: number; pageSize: number }> = [];
let total = allBranches.length;
let fails = false;

mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async (filters: { page: number; pageSize: number }) => {
    calls.push({ page: filters.page, pageSize: filters.pageSize });
    if (fails) return { hasError: true, payload: undefined };
    const start = (filters.page - 1) * filters.pageSize;
    return {
      hasError: false,
      payload: {
        data: allBranches.slice(start, start + filters.pageSize).slice(0, total === 0 ? 0 : undefined),
        total,
        page: filters.page,
        pageSize: filters.pageSize,
        totalPages: Math.ceil(total / filters.pageSize),
      },
    };
  },
}));

const { parseBranchQueryParams } = await import('@/features/stores/utils/branch-params');
const { loadBranchesPage } = await import('@/features/stores/utils/load-branches-page');

beforeEach(() => {
  calls.length = 0;
  total = allBranches.length;
  fails = false;
});

describe('parseBranchQueryParams paging', () => {
  it('falls back to 10 on a size that is not an option (never reaches take)', () => {
    expect(parseBranchQueryParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseBranchQueryParams({ pageSize: '100000' }).pageSize).toBe(10);
    expect(parseBranchQueryParams({ pageSize: 'abc' }).pageSize).toBe(10);
  });

  it('accepts an option and a valid page, and falls back to page 1 on a bad one', () => {
    expect(parseBranchQueryParams({ page: '3', pageSize: '25' })).toMatchObject({ page: 3, pageSize: 25 });
    expect(parseBranchQueryParams({ page: '0' }).page).toBe(1);
    expect(parseBranchQueryParams({ page: '2abc' }).page).toBe(1);
  });
});

describe('loadBranchesPage', () => {
  it('clamps a stale page past the end to the last one (12 branches, 10 per page)', async () => {
    const loaded = await loadBranchesPage('store-1', { page: '99' });

    expect(loaded.page).toBe(2);
    expect(loaded.payload?.data).toHaveLength(2);
    expect(calls.at(-1)?.page).toBe(2);
  });

  it('keeps an existing page as it is, with one read', async () => {
    const loaded = await loadBranchesPage('store-1', { page: '1' });

    expect(loaded.page).toBe(1);
    expect(loaded.payload?.data).toHaveLength(10);
    expect(calls).toHaveLength(1);
  });

  it('keeps the asked page and the real empty state when there is no branch at all', async () => {
    total = 0;
    const loaded = await loadBranchesPage('store-1', { page: '99' });

    expect(loaded.page).toBe(99);
    expect(loaded.payload?.total).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it('reads with a valid page size of the URL and falls back to 10 otherwise', async () => {
    expect((await loadBranchesPage('store-1', { pageSize: '25' })).pageSize).toBe(25);
    expect((await loadBranchesPage('store-1', { pageSize: '5' })).pageSize).toBe(10);
    expect(calls.at(-1)?.pageSize).toBe(10);
  });

  it('returns a null payload when the branches cannot be read', async () => {
    fails = true;
    expect((await loadBranchesPage('store-1', {})).payload).toBeNull();
  });
});
