/**
 * Reconcile Stock To Lots Service — "Igualar el stock a los lotes"
 *
 * Sets a variant × branch's stock to what its lots add up to, for either gap:
 * stock above the lots (units that aren't really there) or below them (units
 * the lots hold that stock lost). Leaves a MANUAL_ADJUSTMENT movement with the
 * reason, like every other lot-driven change (A10).
 *
 * Under the stock lock it re-reads both numbers and rejects if they aren't the
 * ones the user saw (a sale or a lot change meanwhile), and never leaves stock
 * below the units online orders are holding — same floor as "Ajustar stock".
 */

import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { BATCH_STOCK_MOVEMENT_REASONS } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { applyBatchStockDeltaData } from '@/features/product-expiry/data/apply-batch-stock-delta.data';
import { lockBatchStockRowData } from '@/features/product-expiry/data/lock-batch-stock-row.data';
import { sumVariantBranchLotsData } from '@/features/product-expiry/data/sum-variant-branch-lots.data';
import { findExpiryVariantBranchService } from '@/features/product-expiry/services/find-expiry-variant-branch.service';
import type { ReconcileStockToLotsServiceInput } from '@/features/product-expiry/types';
import { BatchStockError } from '@/features/product-expiry/utils/batch-stock-error';
import { sumActiveReservedQuantitiesData } from '@/features/sales/data/sum-active-reserved-quantities.data';
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key';

export async function reconcileStockToLotsService(input: ReconcileStockToLotsServiceInput): Promise<{ stock: number }> {
  const { storeId, variantId, branchId } = input;
  await findExpiryVariantBranchService(storeId, variantId, branchId);

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const stock = await lockBatchStockRowData(tx, variantId, branchId);
    const lots = await sumVariantBranchLotsData(tx, variantId, branchId);

    if (stock !== input.expectedStock || lots !== input.expectedLots) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED);
    }
    if (stock === lots) return { stock };

    const reserved =
      (await sumActiveReservedQuantitiesData(tx, [{ variantId, branchId }])).get(variantBranchKey(variantId, branchId)) ?? 0;
    if (lots < reserved) {
      throw new BatchStockError(PRODUCT_EXPIRY_ERROR_MESSAGES.RECONCILE_BELOW_RESERVED, { lots, reserved });
    }

    await applyBatchStockDeltaData(tx, {
      variantId,
      branchId,
      batchId: null,
      delta: lots - stock,
      previousQuantity: stock,
      reason: BATCH_STOCK_MOVEMENT_REASONS.STOCK_LOTS_RECONCILED,
      createdByUserId: input.createdByUserId,
    });
    return { stock: lots };
  }, STOCK_TRANSACTION_OPTIONS);
}
