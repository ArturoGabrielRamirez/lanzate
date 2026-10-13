/**
 * Regression tests for docs/inventory-batches-expiry.md, hallazgo 6
 * (also docs/branch-delete.md hallazgo #99): enableExpiryTrackingService
 * must refuse to flip Product.tracksExpiry to true when the product
 * already carries VariantInventory stock for a variant+branch that has
 * zero ProductBatch rows behind it — that stock would otherwise be
 * silently overwritten (not summed) the moment the first batch is created,
 * via createBatchService's SUM(ProductBatch) resync.
 *
 * Mocks `@/features/core` directly — same convention as
 * resolve-batch-hold.service.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockProductFindUnique = vi.fn();
const mockVariantInventoryFindMany = vi.fn();
const mockProductBatchFindMany = vi.fn();
const mockProductUpdate = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    product: {
      findUnique: (...args: unknown[]) => mockProductFindUnique(...args),
      update: (...args: unknown[]) => mockProductUpdate(...args),
    },
    variantInventory: {
      findMany: (...args: unknown[]) => mockVariantInventoryFindMany(...args),
    },
    productBatch: {
      findMany: (...args: unknown[]) => mockProductBatchFindMany(...args),
    },
  },
}));

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { enableExpiryTrackingService } from '@/features/product-expiry/services/enable-expiry-tracking.service';

const PRODUCT_ID = 'product-001';
const STORE_ID = 'store-001';

beforeEach(() => {
  vi.clearAllMocks();
  mockProductFindUnique.mockResolvedValue({ id: PRODUCT_ID });
  mockProductUpdate.mockResolvedValue({ id: PRODUCT_ID, tracksExpiry: true });
});

describe('enableExpiryTrackingService — undeclared-stock guard (hallazgo 6)', () => {
  it('throws BATCH_NOT_FOUND when the product does not belong to the store (IDOR)', async () => {
    mockProductFindUnique.mockResolvedValue(null);

    await expect(
      enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID }),
    ).rejects.toThrow(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);

    expect(mockVariantInventoryFindMany).not.toHaveBeenCalled();
    expect(mockProductUpdate).not.toHaveBeenCalled();
  });

  it('allows activation when the product has no stock at all', async () => {
    mockVariantInventoryFindMany.mockResolvedValue([]);

    await enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID });

    expect(mockProductBatchFindMany).not.toHaveBeenCalled();
    expect(mockProductUpdate).toHaveBeenCalledWith({
      where: { id: PRODUCT_ID, storeId: STORE_ID },
      data: { tracksExpiry: true },
    });
  });

  it('blocks activation when a variant+branch has stock but zero batches — the core hallazgo 6 scenario', async () => {
    // VariantInventory.quantity = 50 for variant-001/branch-001, no batches ever created for it.
    mockVariantInventoryFindMany.mockResolvedValue([
      { variantId: 'variant-001', branchId: 'branch-001' },
    ]);
    mockProductBatchFindMany.mockResolvedValue([]);

    await expect(
      enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID }),
    ).rejects.toThrow(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK);

    expect(mockProductUpdate).not.toHaveBeenCalled();
  });

  it('allows activation when every variant+branch with stock already has at least one batch', async () => {
    mockVariantInventoryFindMany.mockResolvedValue([
      { variantId: 'variant-001', branchId: 'branch-001' },
    ]);
    mockProductBatchFindMany.mockResolvedValue([
      { variantId: 'variant-001', branchId: 'branch-001' },
    ]);

    await enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID });

    expect(mockProductUpdate).toHaveBeenCalledWith({
      where: { id: PRODUCT_ID, storeId: STORE_ID },
      data: { tracksExpiry: true },
    });
  });

  it('blocks activation when only ONE of several stocked variant+branch combos lacks a batch', async () => {
    mockVariantInventoryFindMany.mockResolvedValue([
      { variantId: 'variant-001', branchId: 'branch-001' },
      { variantId: 'variant-002', branchId: 'branch-001' },
    ]);
    // Only variant-001/branch-001 has a batch — variant-002/branch-001 does not.
    mockProductBatchFindMany.mockResolvedValue([
      { variantId: 'variant-001', branchId: 'branch-001' },
    ]);

    await expect(
      enableExpiryTrackingService({ productId: PRODUCT_ID, storeId: STORE_ID }),
    ).rejects.toThrow(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK);

    expect(mockProductUpdate).not.toHaveBeenCalled();
  });
});
