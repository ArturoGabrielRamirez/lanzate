/**
 * parseExpiryListParams: the URL of products/expiry → the view, the filters, the sort and the page
 *
 * The keys are the ones the client writes: `view`, `q` (search), `status`, `branch`, `sort`,
 * `page`, `pageSize`. Unknown values fall back to the defaults.
 */

import { describe, expect, it } from 'bun:test';

import { parseExpiryListParams } from '@/features/product-expiry/utils/parse-expiry-list-params';

describe('parseExpiryListParams', () => {
  it('defaults to the tracked view, no filters, name order, page 1 of 10', () => {
    expect(parseExpiryListParams({})).toEqual({
      view: 'tracked',
      search: '',
      status: '',
      branchId: '',
      sort: 'name-asc',
      page: 1,
      pageSize: 10,
    });
  });

  it('reads every key the client writes', () => {
    expect(
      parseExpiryListParams({
        view: 'untracked',
        q: 'leche',
        status: 'EXPIRED',
        branch: 'branch-1',
        sort: 'expiry-asc',
        page: '3',
        pageSize: '25',
      }),
    ).toEqual({
      view: 'untracked',
      search: 'leche',
      status: 'EXPIRED',
      branchId: 'branch-1',
      sort: 'expiry-asc',
      page: 3,
      pageSize: 25,
    });
  });

  it('falls back to the defaults on unknown values', () => {
    const query = parseExpiryListParams({ view: 'other', status: 'BROKEN', sort: 'price', page: '-2', pageSize: '7' });

    expect(query.view).toBe('tracked');
    expect(query.status).toBe('');
    expect(query.sort).toBe('name-asc');
    expect(query.page).toBe(1);
    expect(query.pageSize).toBe(10);
  });

  it('takes the first value of a repeated key', () => {
    expect(parseExpiryListParams({ q: ['yogur', 'leche'] }).search).toBe('yogur');
  });
});
