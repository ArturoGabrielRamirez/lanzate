/**
 * List pagination utils tests
 *
 * Covers the server-side helpers every paginated list uses: reading
 * `page` and `pageSize` from the URL and slicing a full list to one page.
 */

import { describe, expect, it } from 'bun:test';

import { paginate } from '@/features/global/utils/paginate';
import { parseListPagination } from '@/features/global/utils/parse-list-pagination';

const items = Array.from({ length: 25 }, (_, i) => i + 1);

describe('parseListPagination', () => {
  it('reads page and pageSize from the params', () => {
    expect(parseListPagination({ page: '3', pageSize: '25' })).toEqual({ page: 3, pageSize: 25 });
  });

  it('falls back to page 1 when page is 0, negative or not a number', () => {
    expect(parseListPagination({ page: '0' }).page).toBe(1);
    expect(parseListPagination({ page: 'x' }).page).toBe(1);
    expect(parseListPagination({ page: '-2' }).page).toBe(1);
  });

  it('falls back to the default size when pageSize is no longer an option', () => {
    expect(parseListPagination({ pageSize: '5' }).pageSize).toBe(10);
  });

  it('uses the given default size when pageSize is missing or invalid', () => {
    expect(parseListPagination({}, 25).pageSize).toBe(25);
    expect(parseListPagination({ pageSize: '7' }, 50).pageSize).toBe(50);
  });

  it('uses the first element of an array value', () => {
    expect(parseListPagination({ page: ['4', '9'], pageSize: ['50', '10'] })).toEqual({
      page: 4,
      pageSize: 50,
    });
  });
});

describe('paginate', () => {
  it('returns the requested slice and the total', () => {
    expect(paginate(items, 2, 10)).toEqual({ items: items.slice(10, 20), total: 25, page: 2 });
  });

  it('returns the last page when the page is beyond it', () => {
    expect(paginate(items, 9, 10)).toEqual({ items: items.slice(20, 25), total: 25, page: 3 });
  });

  it('returns an empty first page for an empty list', () => {
    expect(paginate([], 4, 10)).toEqual({ items: [], total: 0, page: 1 });
  });
});
