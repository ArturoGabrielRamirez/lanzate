/**
 * parseCashRegisterListParams: the filters, the sort and the paging read from the URL
 */

import { describe, expect, it } from 'bun:test';

import { parseCashRegisterListParams } from '@/features/cash-registers/utils/parse-cash-register-list-params';

describe('parseCashRegisterListParams', () => {
  it('has defaults for an empty URL', () => {
    expect(parseCashRegisterListParams({})).toEqual({
      search: '',
      branchId: '',
      status: '',
      pending: '',
      sort: 'created',
      page: 1,
      pageSize: 10,
    });
  });

  it('reads the filters, the sort and the paging', () => {
    expect(
      parseCashRegisterListParams({
        search: 'norte',
        branchId: 'b1',
        status: 'FREE',
        pending: 'with-pending',
        sort: 'open-longest',
        page: '3',
        pageSize: '25',
      }),
    ).toEqual({ search: 'norte', branchId: 'b1', status: 'FREE', pending: 'with-pending', sort: 'open-longest', page: 3, pageSize: 25 });
  });

  it('takes the first value of a repeated param and ignores an unknown sort or status', () => {
    const parsed = parseCashRegisterListParams({ search: ['a', 'b'], sort: 'nope', status: 'WHATEVER', page: 'x', pageSize: '7' });
    expect(parsed.search).toBe('a');
    expect(parsed.sort).toBe('created');
    expect(parsed.status).toBe('');
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(10);
  });
});
