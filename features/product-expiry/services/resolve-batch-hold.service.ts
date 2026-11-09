/**
 * Resolve Batch Hold Service
 *
 * Clears the holdStatus of a batch that is in PENDING_CREDIT state,
 * indicating that the supplier credit has been received.
 * Only owner or admin can perform this operation.
 *
 * A partial credit takes the uncredited units out of the lot and out of stock,
 * by that difference and with a movement in the history (A10). The stock row is
 * locked first and the lot re-read under it, so a concurrent operation can't
 * leave this working on an old quantity.
 *
 * Before the stock row, the lot's branch (lockBatchLocationData, the order of
 * sales-bajo-stock-lock-order.md): no deadlock with a transfer or a branch
 * close, and the lot's variant and branch, read outside the transaction, are
 * checked again under that lock.
 *
 * Units apartadas (A8) need no check here: the uncredited units leave from a
 * lot on hold, and units on hold never cover a reservation — what can be
 * handed over stays the same, and clearing the hold only adds to it.
 */


import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { BATCH_STOCK_MOVEMENT_REASONS } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { applyBatchStockDeltaData } from '@/features/product-expiry/data/apply-batch-stock-delta.data';
import { lockBatchLocationData } from '@/features/product-expiry/data/lock-batch-location.data';
import { lockBatchStockRowData } from '@/features/product-expiry/data/lock-batch-stock-row.data';
import { updateBatchHoldStatusData } from '@/features/product-expiry/data/update-batch-hold-status.data';
import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import { BatchHoldStatus } from '@/features/product-expiry/types';
import type { ResolveBatchHoldServiceInput } from '@/features/product-expiry/types';

import type { ProductBatch } from '@prisma/client';

export async function resolveBatchHoldService(
  input: ResolveBatchHoldServiceInput,
): Promise<ProductBatch> {
  if (!input.isOwnerOrAdmin) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // storeId filter prevents IDOR across stores
  const found = await prisma.productBatch.findUnique({
    where: { id: input.batchId, storeId: input.storeId },
    select: { variantId: true, branchId: true },
  });

  if (!found) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    // The branch first and the lot's place re-checked under it: a branch closed
    // with "transfer" in the meantime moved it (BATCH_MOVED_MEANWHILE)
    await lockBatchLocationData(tx, input.batchId, found);
    const previousQuantity = found.variantId ? await lockBatchStockRowData(tx, found.variantId, found.branchId) : 0;
    const batch = await tx.productBatch.findUniqueOrThrow({
      where: { id: input.batchId },
      select: { holdStatus: true, quantity: true },
    });

    if (batch.holdStatus !== BatchHoldStatus.PENDING_CREDIT) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_ON_HOLD);
    }

    const credited = input.creditedQuantity ?? batch.quantity;
    if (credited > batch.quantity) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.CREDITED_QUANTITY_EXCEEDS_BATCH);
    }

    // Partial credit: the uncredited units leave the lot and the stock
    if (credited < batch.quantity) {
      await updateBatchQuantityData({ batchId: input.batchId, quantity: credited }, tx);
      if (found.variantId) {
        await applyBatchStockDeltaData(tx, {
          variantId: found.variantId,
          branchId: found.branchId,
          batchId: input.batchId,
          delta: credited - batch.quantity,
          previousQuantity,
          reason: BATCH_STOCK_MOVEMENT_REASONS.BATCH_PARTIAL_CREDIT,
          createdByUserId: input.resolvedByUserId,
        });
      }
    }
    return updateBatchHoldStatusData({ batchId: input.batchId, holdStatus: null }, tx);
  }, STOCK_TRANSACTION_OPTIONS);
}
