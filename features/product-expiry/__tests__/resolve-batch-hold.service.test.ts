/**
 * Regression tests for docs/inventory-batches-expiry.md, hallazgo 1:
 * resolveBatchHoldService must reject batches that are not currently on
 * PENDING_CREDIT hold, so it can't be used as a side door to reduce a
 * healthy batch's quantity without going through report → approve.
 *
 * Mocks `@/features/core` directly (resolveBatchHoldService opens its own
 * `prisma.$transaction`) — same convention as cancel-order-concurrency.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindUnique = vi.fn();
const mockTransaction = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    productBatch: { findUnique: (...args: unknown[]) => mockFindUnique(...args) },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}));

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { resolveBatchHoldService } from '@/features/product-expiry/services/resolve-batch-hold.service';

const BATCH_ID = 'batch-001';
const STORE_ID = 'store-001';

function baseInput(creditedQuantity: number | null = null) {
  return {
    batchId: BATCH_ID,
    storeId: STORE_ID,
    isOwnerOrAdmin: true,
    creditedQuantity,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('resolveBatchHoldService — hold-status guard (hallazgo 1)', () => {
  it('throws BATCH_NOT_ON_HOLD when the batch has no hold at all, and never opens a transaction', async () => {
    mockFindUnique.mockResolvedValue({
      id: BATCH_ID,
      holdStatus: null,
      quantity: 20,
      variantId: 'variant-001',
      branchId: 'branch-001',
    });

    await expect(resolveBatchHoldService(baseInput(0))).rejects.toThrow(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_ON_HOLD,
    );
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it('throws BATCH_NOT_ON_HOLD for a batch whose hold was already resolved', async () => {
    mockFindUnique.mockResolvedValue({
      id: BATCH_ID,
      holdStatus: null,
      quantity: 10,
      variantId: 'variant-001',
      branchId: 'branch-001',
    });

    await expect(resolveBatchHoldService(baseInput())).rejects.toThrow(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_ON_HOLD,
    );
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it('proceeds normally when the batch is on PENDING_CREDIT hold', async () => {
    mockFindUnique.mockResolvedValue({
      id: BATCH_ID,
      holdStatus: 'PENDING_CREDIT',
      quantity: 10,
      variantId: 'variant-001',
      branchId: 'branch-001',
    });
    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        productBatch: {
          update: vi.fn().mockResolvedValue({ id: BATCH_ID, holdStatus: null }),
          aggregate: vi.fn().mockResolvedValue({ _sum: { quantity: 10 } }),
        },
        variantInventory: {
          upsert: vi.fn().mockResolvedValue({}),
        },
      };
      return callback(tx);
    });

    await expect(resolveBatchHoldService(baseInput())).resolves.toBeDefined();
    expect(mockTransaction).toHaveBeenCalledTimes(1);
  });
});
