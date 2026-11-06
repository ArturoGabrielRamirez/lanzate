/**
 * getPendingBatchAdjustmentsCountAction Tests
 *
 * The count of reports waiting for approval goes action → service → data, with the same gate as the
 * expiry pages: the owner, or an employee who can report (`can_manage_stock`) or approve
 * (`can_approve_batch_adjustments`); anyone else, or someone with no access to the store, gets an
 * error and no number.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

let accessContext: unknown = null;
const countedStores: string[] = [];

mock.module('@/features/auth/utils', () => ({ requireAuth: async () => ({ dbUser: { id: 'u1' } }) }));
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => accessContext,
}));
mock.module('@/features/product-expiry/services/count-pending-batch-adjustments.service', () => ({
  countPendingBatchAdjustmentsService: async (storeId: string) => {
    countedStores.push(storeId);
    return 3;
  },
}));

const { getPendingBatchAdjustmentsCountAction } = await import(
  '@/features/product-expiry/actions/get-pending-batch-adjustments-count.action'
);

const store = { id: 'store-1' };
const employee = (permissions: Record<string, boolean>) => ({ isOwner: false, store, permissions });

beforeEach(() => {
  accessContext = null;
  countedStores.length = 0;
});

describe('getPendingBatchAdjustmentsCountAction', () => {
  it('counts the reports of the store for its owner', async () => {
    accessContext = { isOwner: true, store, permissions: null };

    const result = await getPendingBatchAdjustmentsCountAction('shop');

    expect(result.hasError).toBe(false);
    expect(result.payload).toBe(3);
    expect(countedStores).toEqual(['store-1']);
  });

  it('counts them for an employee who can only report, and for one who can only approve', async () => {
    accessContext = employee({ can_manage_stock: true, can_approve_batch_adjustments: false });
    expect((await getPendingBatchAdjustmentsCountAction('shop')).payload).toBe(3);

    accessContext = employee({ can_manage_stock: false, can_approve_batch_adjustments: true });
    expect((await getPendingBatchAdjustmentsCountAction('shop')).payload).toBe(3);
  });

  it('refuses an employee with neither permission, without counting', async () => {
    accessContext = employee({ can_manage_stock: false, can_approve_batch_adjustments: false });

    const result = await getPendingBatchAdjustmentsCountAction('shop');

    expect(result.hasError).toBe(true);
    expect(countedStores).toEqual([]);
  });

  it('refuses who has no access to the store', async () => {
    const result = await getPendingBatchAdjustmentsCountAction('shop');

    expect(result.hasError).toBe(true);
    expect(countedStores).toEqual([]);
  });
});
