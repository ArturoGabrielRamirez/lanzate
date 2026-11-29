/**
 * Expiry actions that take a page size from the client
 *
 * `getUntrackedExpiryProductsAction(subdomain, search, page, pageSize)` and
 * `getBatchAdjustmentsByStoreAction(subdomain, { pageSize })` must not hand an arbitrary size to
 * their service (and from there to Prisma `take`): only the footer options, plus the 5 that the
 * recent-reports dialog asks for, go through; anything else becomes 10.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const untrackedCalls: number[] = [];
const adjustmentCalls: Array<number | undefined> = [];

mock.module('@/features/auth/utils', () => ({ requireAuth: async () => ({ dbUser: { id: 'u1' } }) }));
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => ({
    isOwner: true,
    store: { id: 'store-1' },
    permissions: {},
  }),
}));
mock.module('@/features/product-expiry/services/require-expiry-view-access.service', () => ({
  requireExpiryViewAccessService: async () => ({ storeId: 'store-1' }),
}));
mock.module('@/features/product-expiry/services/get-products-without-expiry-tracking.service', () => ({
  getProductsWithoutExpiryTrackingService: async (_storeId: string, _search: string | undefined, _page: number, pageSize: number) => {
    untrackedCalls.push(pageSize);
    return { products: [], total: 0, page: 1 };
  },
}));
mock.module('@/features/product-expiry/services/get-batch-adjustments-by-store.service', () => ({
  getBatchAdjustmentsByStoreService: async ({ filters }: { filters: { pageSize?: number } }) => {
    adjustmentCalls.push(filters.pageSize);
    return { adjustments: [], total: 0, page: 1, pageSize: filters.pageSize ?? 10 };
  },
}));

const { getUntrackedExpiryProductsAction } = await import(
  '@/features/product-expiry/actions/get-untracked-expiry-products.action'
);
const { getBatchAdjustmentsByStoreAction } = await import(
  '@/features/product-expiry/actions/get-batch-adjustments-by-store.action'
);

beforeEach(() => {
  untrackedCalls.length = 0;
  adjustmentCalls.length = 0;
});

describe('getUntrackedExpiryProductsAction page size', () => {
  it('passes an option through', async () => {
    await getUntrackedExpiryProductsAction('shop', undefined, 1, 25);
    expect(untrackedCalls).toEqual([25]);
  });

  it('turns a size that is not an option into 10', async () => {
    await getUntrackedExpiryProductsAction('shop', undefined, 1, 100000);
    await getUntrackedExpiryProductsAction('shop', undefined, 1, 5);
    expect(untrackedCalls).toEqual([10, 10]);
  });
});

describe('getBatchAdjustmentsByStoreAction page size', () => {
  it('passes an option and the 5 of the recent-reports dialog through', async () => {
    await getBatchAdjustmentsByStoreAction('shop', { pageSize: '50' });
    await getBatchAdjustmentsByStoreAction('shop', { pageSize: '5' });
    expect(adjustmentCalls).toEqual([50, 5]);
  });

  it('turns any other size into 10, and keeps the service default when there is none', async () => {
    await getBatchAdjustmentsByStoreAction('shop', { pageSize: '100000' });
    await getBatchAdjustmentsByStoreAction('shop', { pageSize: '7' });
    await getBatchAdjustmentsByStoreAction('shop', {});
    expect(adjustmentCalls).toEqual([10, 10, undefined]);
  });
});
