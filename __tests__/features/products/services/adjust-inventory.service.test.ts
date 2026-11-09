/**
 * adjustInventoryService Tests
 *
 * The checks before a stock adjustment writes: the branch and the variant belong to the store,
 * the variant isn't archived, the product does not move its stock by batches, and the variant
 * counts its stock.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import type { InventoryAdjustContext } from '@/features/products/types/adjust-inventory.types';

const getContext = mock(async (): Promise<InventoryAdjustContext> => ({
  branch: { storeId: 'store-1' },
  variant: { trackInventory: true, deletedAt: null, product: { trackInventory: true, tracksExpiry: false, storeId: 'store-1' } },
}));
const adjust = mock(async () => ({ quantity: 15 }));

mock.module('@/features/products/data/get-inventory-adjust-context.data', () => ({ getInventoryAdjustContextData: getContext }));
mock.module('@/features/products/data/adjust-inventory.data', () => ({ adjustInventoryData: adjust }));

const { adjustInventoryService } = await import('@/features/products/services/adjust-inventory.service');

const input = { variantId: 'v1', branchId: 'b1', delta: 5, reason: 'STOCK_RECEIVED' as const };

beforeEach(() => {
  getContext.mockClear();
  adjust.mockClear();
});

describe('adjustInventoryService', () => {
  it('adjusts the stock and says who did it', async () => {
    const result = await adjustInventoryService(input, 'store-1', 'user-1');

    expect(result).toEqual({ quantity: 15 });
    expect(adjust).toHaveBeenCalledWith({ ...input, userId: 'user-1' });
  });

  it('rejects a branch of another store', async () => {
    getContext.mockResolvedValueOnce({
      branch: { storeId: 'other-store' },
      variant: { trackInventory: true, deletedAt: null, product: { trackInventory: true, tracksExpiry: false, storeId: 'store-1' } },
    });

    await expect(adjustInventoryService(input, 'store-1', 'user-1')).rejects.toThrow('products.errors.branchNotFound');
    expect(adjust).not.toHaveBeenCalled();
  });

  it('rejects a variant of another store, or one that does not exist', async () => {
    getContext.mockResolvedValueOnce({
      branch: { storeId: 'store-1' },
      variant: { trackInventory: true, deletedAt: null, product: { trackInventory: true, tracksExpiry: false, storeId: 'other-store' } },
    });
    await expect(adjustInventoryService(input, 'store-1', 'user-1')).rejects.toThrow('products.errors.variantNotFound');

    getContext.mockResolvedValueOnce({ branch: { storeId: 'store-1' }, variant: null });
    await expect(adjustInventoryService(input, 'store-1', 'user-1')).rejects.toThrow('products.errors.variantNotFound');
    expect(adjust).not.toHaveBeenCalled();
  });

  it('rejects an archived variant: its stock went to 0 and stays there (sales-bajo-archived-variant-stock.md)', async () => {
    getContext.mockResolvedValueOnce({
      branch: { storeId: 'store-1' },
      variant: { trackInventory: true, deletedAt: new Date(), product: { trackInventory: true, tracksExpiry: false, storeId: 'store-1' } },
    });

    await expect(adjustInventoryService(input, 'store-1', 'user-1')).rejects.toThrow('products.errors.variantArchived');
    expect(adjust).not.toHaveBeenCalled();
  });

  it('rejects a product that tracks expiry: its stock moves by batches', async () => {
    getContext.mockResolvedValueOnce({
      branch: { storeId: 'store-1' },
      variant: { trackInventory: true, deletedAt: null, product: { trackInventory: true, tracksExpiry: true, storeId: 'store-1' } },
    });

    await expect(adjustInventoryService(input, 'store-1', 'user-1')).rejects.toThrow('products.errors.stockManagedByExpiry');
    expect(adjust).not.toHaveBeenCalled();
  });

  it('rejects an unlimited variant: there is no quantity to adjust', async () => {
    getContext.mockResolvedValueOnce({
      branch: { storeId: 'store-1' },
      variant: { trackInventory: false, deletedAt: null, product: { trackInventory: true, tracksExpiry: false, storeId: 'store-1' } },
    });

    await expect(adjustInventoryService(input, 'store-1', 'user-1')).rejects.toThrow('products.errors.stockNotTracked');
    expect(adjust).not.toHaveBeenCalled();
  });
});
