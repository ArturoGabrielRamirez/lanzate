/**
 * transferInventoryService — an archived variant can't move stock.
 *
 * Bajo "archivar una variante con stock lo deja inmóvil"
 * (agent-os/audits/sales-bajo-archived-variant-stock.md): archiving took its
 * stock to 0 and it stays there, so "Transferir" rejects it with
 * VARIANT_ARCHIVED before reading anything else. (The data layer re-checks it
 * inside the transaction; that part needs a database.)
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import type { InventoryTransferActionInput } from '@/features/products/types/inventory-transfer.types';

const variant = { productId: 'product-1', deletedAt: null as Date | null, product: { storeId: 'store-1', tracksExpiry: false } };
const getBranch = mock(async () => ({ storeId: 'store-1' }));
const transfer = mock(async () => ({ ok: true }));

mock.module('@/features/products/data/get-variant-with-store.data', () => ({ getVariantWithStoreData: async () => variant }));
mock.module('@/features/stores/data/get-branch-with-store.data', () => ({ getBranchWithStoreData: getBranch }));
mock.module('@/features/products/data/get-inventory.data', () => ({ getInventoryData: async () => ({ quantity: 10 }) }));
mock.module('@/features/products/data/transfer-inventory.data', () => ({
  transferInventoryData: transfer,
  transferInventoryWithBatchesData: transfer,
}));

const { transferInventoryService } = await import('@/features/products/services/transfer-inventory.service');

const input = { variantId: 'variant-1', sourceBranchId: 'branch-a', destinationBranchId: 'branch-b', quantity: 2 } as InventoryTransferActionInput;

async function rejectionOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as Error;
  }
}

beforeEach(() => {
  variant.deletedAt = null;
  getBranch.mockClear();
  transfer.mockClear();
});

describe('transferInventoryService — archived variant', () => {
  it('rejects an archived variant with VARIANT_ARCHIVED, without reading branches or transferring', async () => {
    variant.deletedAt = new Date();

    const error = await rejectionOf(transferInventoryService(input, 'store-1', 'user-1'));

    expect(error?.message).toBe('products.errors.variantArchived');
    expect(getBranch).not.toHaveBeenCalled();
    expect(transfer).not.toHaveBeenCalled();
  });

  it('a live variant transfers as before', async () => {
    await transferInventoryService(input, 'store-1', 'user-1');

    expect(transfer).toHaveBeenCalledTimes(1);
  });
});
