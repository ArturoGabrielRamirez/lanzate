/**
 * Resolve Batch Hold Service
 *
 * Clears the holdStatus of a batch that is in PENDING_CREDIT state,
 * indicating that the supplier credit has been received.
 * Only owner or admin can perform this operation.
 */


import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { updateBatchHoldStatusData } from '@/features/product-expiry/data/update-batch-hold-status.data';
import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import { BatchHoldStatus } from '@/features/product-expiry/types';
import type { ResolveBatchHoldServiceInput } from '@/features/product-expiry/types';

import { Prisma, type ProductBatch } from '@prisma/client';

export async function resolveBatchHoldService(
  input: ResolveBatchHoldServiceInput,
): Promise<ProductBatch> {
  if (!input.isOwnerOrAdmin) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // storeId filter prevents IDOR across stores
  const batch = await prisma.productBatch.findUnique({
    where: { id: input.batchId, storeId: input.storeId },
    select: { id: true, holdStatus: true, quantity: true, variantId: true, branchId: true },
  });

  if (!batch) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  if (batch.holdStatus !== BatchHoldStatus.PENDING_CREDIT) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_ON_HOLD);
  }

  if (input.creditedQuantity !== null && input.creditedQuantity !== undefined && input.creditedQuantity > batch.quantity) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.CREDITED_QUANTITY_EXCEEDS_BATCH);
  }

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    // If partial credit: deduct uncredited units from stock
    const credited = input.creditedQuantity ?? batch.quantity;
    if (credited < batch.quantity) {
      await updateBatchQuantityData({ batchId: input.batchId, quantity: credited }, tx);

      // Sync VariantInventory after partial credit quantity reduction
      if (batch.variantId) {
        // Lock the VariantInventory row before reading the batch aggregate so this
        // transaction serializes against any concurrent sale/batch operation on the
        // same variant+branch instead of overwriting it with a stale SUM
        // (docs/inventory-batches-expiry.md hallazgo 2).
        await tx.$executeRaw(
          Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${batch.variantId} AND branch_id = ${batch.branchId} FOR UPDATE`,
        );

        const { _sum } = await tx.productBatch.aggregate({
          where: { variantId: batch.variantId, branchId: batch.branchId, quantity: { gt: 0 } },
          _sum: { quantity: true },
        });
        await tx.variantInventory.upsert({
          where: { variantId_branchId: { variantId: batch.variantId, branchId: batch.branchId } },
          update: { quantity: _sum.quantity ?? 0 },
          create: { variantId: batch.variantId, branchId: batch.branchId, quantity: _sum.quantity ?? 0 },
        });
      }
    }
    return updateBatchHoldStatusData({ batchId: input.batchId, holdStatus: null }, tx);
  });
}
