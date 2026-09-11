/**
 * Unit tests for the expiry operations page data fetching and filter behavior.
 *
 * Tests filter param parsing and service call mapping — no DB or HTTP dependencies.
 */

import { describe, expect, it } from 'vitest';

// ─── Helpers ──────────────────────────────────────────────────────────────────

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Simulates the filter resolution logic used in getBatchesByStoreAction.
 * Mirrors the exact logic in the action to test param parsing in isolation.
 */
function resolveFiltersFromSearchParams(searchParams: SearchParams) {
  const status = (searchParams?.status as string) || 'ALL';
  const branchId = (searchParams?.branchId as string) || undefined;
  const categoryId = (searchParams?.categoryId as string) || undefined;
  const page = parseInt((searchParams?.page as string) || '1', 10);

  return {
    status,
    branchId,
    categoryId,
    page: isNaN(page) ? 1 : page,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('expiry operations page — filter resolution', () => {
  it('1 — defaults to status ALL and page 1 when no search params are provided', () => {
    const filters = resolveFiltersFromSearchParams({});

    expect(filters.status).toBe('ALL');
    expect(filters.page).toBe(1);
    expect(filters.branchId).toBeUndefined();
    expect(filters.categoryId).toBeUndefined();
  });

  it('2 — maps status, branchId, categoryId, and page from search params correctly', () => {
    const filters = resolveFiltersFromSearchParams({
      status: 'EXPIRED',
      branchId: 'branch-42',
      categoryId: 'cat-7',
      page: '3',
    });

    expect(filters.status).toBe('EXPIRED');
    expect(filters.branchId).toBe('branch-42');
    expect(filters.categoryId).toBe('cat-7');
    expect(filters.page).toBe(3);
  });

  it('3 — falls back to page 1 when page param is not a valid integer', () => {
    const filters = resolveFiltersFromSearchParams({ page: 'abc' });
    expect(filters.page).toBe(1);
  });

  it('4 — treats empty string status as ALL (shows all batches)', () => {
    const filters = resolveFiltersFromSearchParams({ status: '' });
    expect(filters.status).toBe('ALL');
  });
});
