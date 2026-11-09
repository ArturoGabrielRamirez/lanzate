/**
 * Declare Untracked Stock Service — "Cargar como lote"
 *
 * Stock without a lot (stock above SUM(lots)) is units that are there but have
 * no expiry date in the system, so sales take them as good units (M9). This
 * gives them one: a lot of up to that many units, WITHOUT moving stock — the
 * units already are in stock. Creating a lot the normal way (createBatchService)
 * would add them again, since lot changes move stock by their difference (A10).
 *
 * Under the stock lock the gap is recomputed: a sale meanwhile can't let this
 * declare more units than are left without a lot.
 *
 * lockBatchStockRowData takes the branch and the variant before the stock row
 * (sales-bajo-stock-lock-order.md): archiving the variant, deleting its
 * product, a transfer or a branch close at the same instant goes first or
 * waits — it used to hold the stock row and then ask for the variant when
 * inserting the lot, the opposite of an archive (deadlock). After an archive
 * the stock is 0, so this rejects with STOCK_LOT_GAP_CHANGED.
 */

import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { lockBatchStockRowData } from '@/features/product-expiry/data/lock-batch-stock-row.data';
import { sumVariantBranchLotsData } from '@/features/product-expiry/data/sum-variant-branch-lots.data';
import { findExpiryVariantBranchService } from '@/features/product-expiry/services/find-expiry-variant-branch.service';
import type { DeclareUntrackedStockServiceInput } from '@/features/product-expiry/types';
import { BatchStockError } from '@/features/product-expiry/utils/batch-stock-error';

import type { ProductBatch } from '@prisma/client';

export async function declareUntrackedStockService(input: DeclareUntrackedStockServiceInput): Promise<ProductBatch> {
  const { storeId, variantId, branchId, quantity } = input;
  const productId = await findExpiryVariantBranchService(storeId, variantId, branchId);

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const stock = await lockBatchStockRowData(tx, variantId, branchId);
    const lots = await sumVariantBranchLotsData(tx, variantId, branchId);
    const untracked = Math.max(0, stock - lots);

    if (untracked === 0) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED);
    if (quantity > untracked) {
      throw new BatchStockError(PRODUCT_EXPIRY_ERROR_MESSAGES.UNTRACKED_QUANTITY_EXCEEDED, { available: untracked });
    }

    return createBatchData(
      {
        storeId,
        productId,
        variantId,
        branchId,
        batchCode: input.batchCode?.trim() || null,
        quantity,
        expiryDate: input.expiryDate,
        receivedAt: new Date(),
      },
      tx,
    );
  }, STOCK_TRANSACTION_OPTIONS);
}
