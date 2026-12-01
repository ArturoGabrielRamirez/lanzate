/**
 * enableExpiryTrackingService: the guard against stock without lots
 *
 * Unit test. No database: `@/features/core` is replaced by a fake `prisma` (mockBarrelExports) and
 * the data function `hasUndeclaredStockData` is mocked, so nothing here reaches the database in
 * `.env`. The test against the real database is enable-expiry-tracking.service.dbtest.ts.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';

const STORE_ID = 'store-1';
const OTHER_STORE_ID = 'store-2';
const PRODUCT_ID = 'product-1';

/** Products of the fake database: id -> storeId (null deletedAt). */
const productStore = new Map<string, string>([[PRODUCT_ID, STORE_ID]]);

const findUnique = mock(async (args: { where: { id: string; storeId: string; deletedAt: null } }) =>
  productStore.get(args.where.id) === args.where.storeId ? { id: args.where.id } : null,
);
const update = mock(async (_args: unknown) => ({}));
const hasUndeclaredStock = mock(async (_productId: string) => false);

mock.module('@/features/core', () => mockBarrelExports('features/core/index.ts', { prisma: { product: { findUnique, update } } }));
mock.module('@/features/product-expiry/data/has-undeclared-stock.data', () => ({
  hasUndeclaredStockData: hasUndeclaredStock,
}));

const { enableExpiryTrackingService } = await import('@/features/product-expiry/services/enable-expiry-tracking.service');

async function messageOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('enableExpiryTrackingService (guard)', () => {
  beforeEach(() => {
    findUnique.mockClear();
    update.mockClear();
    hasUndeclaredStock.mockClear();
    hasUndeclaredStock.mockResolvedValue(false);
  });

  it('turns tracksExpiry on when no variant × branch has a gap', async () => {
    await enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID });

    expect(hasUndeclaredStock).toHaveBeenCalledWith(PRODUCT_ID);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0]).toEqual({
      where: { id: PRODUCT_ID, storeId: STORE_ID },
      data: { tracksExpiry: true },
    });
  });

  it('rejects with PRODUCT_HAS_UNTRACKED_STOCK when there is a gap, and does not update the product', async () => {
    hasUndeclaredStock.mockResolvedValue(true);

    const message = await messageOf(enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID }));

    expect(message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK);
    expect(hasUndeclaredStock).toHaveBeenCalledWith(PRODUCT_ID);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a product of another store with BATCH_NOT_FOUND, without checking gaps or updating', async () => {
    const message = await messageOf(enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: OTHER_STORE_ID }));

    expect(message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    expect(hasUndeclaredStock).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a product that does not exist with BATCH_NOT_FOUND', async () => {
    const message = await messageOf(enableExpiryTrackingService({ productId: 'missing', storeId: STORE_ID }));

    expect(message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    expect(update).not.toHaveBeenCalled();
  });

  it('looks the product up by id, store and not-deleted (it cannot enable a deleted product)', async () => {
    await enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID });

    expect(findUnique.mock.calls[0][0].where).toEqual({ id: PRODUCT_ID, storeId: STORE_ID, deletedAt: null });
  });

  it('PRODUCT_HAS_UNTRACKED_STOCK is a message key that no longer says "ajustá a cero"', async () => {
    expect(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK).toBe('errors.productExpiry.productHasUntrackedStock');
  });
});
