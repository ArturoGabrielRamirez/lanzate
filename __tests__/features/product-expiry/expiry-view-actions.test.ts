/**
 * Expiry page actions Tests
 *
 * What the expiry page shows (the products that track expiry, the ones that do not and how many)
 * goes action → service → data, behind one gate (`requireExpiryViewAccessService`): the owner, or
 * an employee who can report (`can_manage_stock`) or approve (`can_approve_batch_adjustments`).
 * Anyone else, or someone with no access to the store, gets an error and the data is never read.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

let accessContext: unknown = null;
const calls: string[] = [];

mock.module('@/features/auth/utils', () => ({ requireAuth: async () => ({ dbUser: { id: 'u1' } }) }));
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => accessContext,
}));
mock.module('@/features/product-expiry/services/get-products-with-expiry-tracking.service', () => ({
  getProductsWithExpiryTrackingService: async (storeId: string, query: { page: number }) => {
    calls.push(`tracked:${storeId}:${query.page}`);
    return { products: [{ id: 'p1' }], total: 1, page: query.page };
  },
}));
mock.module('@/features/product-expiry/services/get-products-without-expiry-tracking.service', () => ({
  getProductsWithoutExpiryTrackingService: async (storeId: string, search: string | undefined, page: number, pageSize: number) => {
    calls.push(`untracked:${storeId}:${search ?? ''}:${page}:${pageSize}`);
    return { products: [{ id: 'p2', name: 'Leche' }], total: 1, page };
  },
}));
mock.module('@/features/product-expiry/services/count-products-without-expiry-tracking.service', () => ({
  countProductsWithoutExpiryTrackingService: async (storeId: string) => {
    calls.push(`count:${storeId}`);
    return 12;
  },
}));

const { getTrackedExpiryProductsAction } = await import('@/features/product-expiry/actions/get-tracked-expiry-products.action');
const { getUntrackedExpiryProductsAction } = await import('@/features/product-expiry/actions/get-untracked-expiry-products.action');
const { countUntrackedExpiryProductsAction } = await import('@/features/product-expiry/actions/count-untracked-expiry-products.action');

const store = { id: 'store-1' };
const QUERY = { search: '', status: '', branchId: '', sort: 'name-asc' as const, page: 1, pageSize: 10 };
const employee = (permissions: Record<string, boolean>) => ({ isOwner: false, store, permissions });

beforeEach(() => {
  accessContext = null;
  calls.length = 0;
});

describe('the actions of the expiry page', () => {
  it('give the owner the products that track expiry, the ones that do not and their count', async () => {
    accessContext = { isOwner: true, store, permissions: null };

    const tracked = await getTrackedExpiryProductsAction('shop', QUERY);
    const untracked = await getUntrackedExpiryProductsAction('shop', undefined, 1, 10);
    const count = await countUntrackedExpiryProductsAction('shop');

    expect(tracked.payload as unknown).toEqual({ products: [{ id: 'p1' }], total: 1, page: 1 });
    expect(untracked.payload as unknown).toEqual({ products: [{ id: 'p2', name: 'Leche' }], total: 1, page: 1 });
    expect(count.payload).toBe(12);
    expect(calls).toEqual(['tracked:store-1:1', 'untracked:store-1::1:10', 'count:store-1']);
  });

  it('pass the search and the page to the list of the products that do not track expiry', async () => {
    accessContext = { isOwner: true, store, permissions: null };

    await getUntrackedExpiryProductsAction('shop', 'lec', 2, 25);

    expect(calls).toEqual(['untracked:store-1:lec:2:25']);
  });

  it('are open to an employee who can only report and to one who can only approve', async () => {
    accessContext = employee({ can_manage_stock: true, can_approve_batch_adjustments: false });
    expect((await countUntrackedExpiryProductsAction('shop')).payload).toBe(12);

    accessContext = employee({ can_manage_stock: false, can_approve_batch_adjustments: true });
    expect((await countUntrackedExpiryProductsAction('shop')).payload).toBe(12);
  });

  it('refuse an employee with neither permission, and never read the data', async () => {
    accessContext = employee({ can_manage_stock: false, can_approve_batch_adjustments: false });

    const results = [
      await getTrackedExpiryProductsAction('shop', QUERY),
      await getUntrackedExpiryProductsAction('shop', undefined, 1, 10),
      await countUntrackedExpiryProductsAction('shop'),
    ];

    expect(results.map((result) => result.hasError)).toEqual([true, true, true]);
    expect(calls).toEqual([]);
  });

  it('refuse who has no access to the store', async () => {
    const result = await getTrackedExpiryProductsAction('shop', QUERY);

    expect(result.hasError).toBe(true);
    expect(calls).toEqual([]);
  });
});
