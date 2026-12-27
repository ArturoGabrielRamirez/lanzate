/**
 * normalizePageSize
 *
 * A page size that reaches a server action as a plain number (not through the URL, so not through
 * `parseListPagination`) is kept only when it is one of PAGE_SIZE_OPTIONS or one the caller allows
 * explicitly; anything else falls back to the default, so it never reaches a query's `take`.
 */

import { describe, expect, it } from 'bun:test';

import { normalizePageSize } from '@/features/global/utils/normalize-page-size';

describe('normalizePageSize', () => {
  it('keeps every option of the footer', () => {
    for (const size of [10, 25, 50, 100]) expect(normalizePageSize(size)).toBe(size);
  });

  it('falls back to 10 on a size that is not an option, huge, zero, negative or not an integer', () => {
    for (const size of [5, 100000, 0, -10, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(normalizePageSize(size)).toBe(10);
    }
  });

  it('keeps a size the caller allows explicitly, and nothing else outside the options', () => {
    expect(normalizePageSize(5, [5])).toBe(5);
    expect(normalizePageSize(7, [5])).toBe(10);
  });
});
