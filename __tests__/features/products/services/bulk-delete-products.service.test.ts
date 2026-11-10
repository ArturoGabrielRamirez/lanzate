/**
 * bulkDeleteProductsService — products that can't be deleted are skipped.
 *
 * sales-bajo-archived-variant-stock.md, decision 4: each product goes through
 * archiveOrDeleteProductData in its own transaction; one blocked by an order in
 * progress or by batches is counted in `skipped` instead of failing the whole
 * selection. Any other error still fails. Only the store's products are touched.
 *
 * No database: `@/lib/prisma` and the data function are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';

const outcomes = new Map<string, 'deleted' | 'archived' | Error>();
const archiveOrDelete = mock(async (_tx: unknown, productId: string, _actorUserId?: string | null) => {
  const outcome = outcomes.get(productId) ?? 'deleted';
  if (outcome instanceof Error) throw outcome;
  return outcome;
});
const findMany = mock(async (args: { where: { id: { in: string[] }; storeId: string } }) =>
  args.where.id.in.filter((id) => id !== 'other-store').map((id) => ({ id })),
);

mock.module('@/lib/prisma', () => ({
  prisma: {
    product: { findMany },
    $transaction: (callback: (tx: unknown) => unknown) => callback({}),
  },
}));
mock.module('@/features/products/data/archive-or-delete-product.data', () => ({ archiveOrDeleteProductData: archiveOrDelete }));

const { bulkDeleteProductsService } = await import('@/features/products/services/delete-product.service');

async function rejectionOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as Error;
  }
}

beforeEach(() => {
  outcomes.clear();
  archiveOrDelete.mockClear();
  findMany.mockClear();
});

describe('bulkDeleteProductsService', () => {
  it('skips the blocked products and counts them', async () => {
    outcomes.set('p2', new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_PENDING_ORDERS));
    outcomes.set('p3', new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_ACTIVE_BATCHES));
    outcomes.set('p4', 'archived');

    const result = await bulkDeleteProductsService(['p1', 'p2', 'p3', 'p4'], 'store-1', 'user-1');

    expect(result).toEqual({ count: 2, skipped: 2 });
    expect(archiveOrDelete).toHaveBeenCalledTimes(4);
    expect(archiveOrDelete.mock.calls[0]).toEqual([{}, 'p1', 'user-1']);
  });

  it('only touches the store products', async () => {
    const result = await bulkDeleteProductsService(['p1', 'other-store'], 'store-1');

    expect(findMany.mock.calls[0][0].where.storeId).toBe('store-1');
    expect(result).toEqual({ count: 1, skipped: 0 });
  });

  it('any other error still fails', async () => {
    outcomes.set('p1', new Error('boom'));

    const error = await rejectionOf(bulkDeleteProductsService(['p1'], 'store-1'));

    expect(error?.message).toBe('boom');
  });
});
