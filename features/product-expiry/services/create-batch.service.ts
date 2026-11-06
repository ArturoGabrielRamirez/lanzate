/**
 * Create Batch Service
 *
 * Validates store/product/branch ownership, creates the batch, adds its units
 * to the stock of its variant × branch (by the difference, with a movement in
 * the history — A10) and returns it with a computed expiryStatus.
 *
 * Used by Vencimientos (create-batch-dialog) and "Agregar lote" in Editar producto.
 */

import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { BATCH_STOCK_MOVEMENT_REASONS, DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { applyBatchStockDeltaData } from '@/features/product-expiry/data/apply-batch-stock-delta.data';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { lockBatchStockRowData } from '@/features/product-expiry/data/lock-batch-stock-row.data';
import type { CreateBatchServiceInput, ProductBatchWithStatus } from '@/features/product-expiry/types';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

export async function createBatchService(
  input: CreateBatchServiceInput,
): Promise<ProductBatchWithStatus> {
  // Validate product belongs to store
  const product = await prisma.product.findUnique({
    where: { id: input.productId, storeId: input.storeId },
    select: { id: true, tracksExpiry: true, expiryAlertDaysOverride: true },
  });

  if (!product) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  if (!product.tracksExpiry) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_NOT_TRACKING_EXPIRY);
  }

  // Validate branch belongs to store
  const branch = await prisma.branch.findUnique({
    where: { id: input.branchId, storeId: input.storeId, deletedAt: null },
    select: { id: true },
  });

  if (!branch) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  // Resolve effective threshold
  const alertSettings = await prisma.storeAlertSettings.findUnique({
    where: { storeId: input.storeId },
    select: { expiryAlertDaysThreshold: true },
  });

  const effectiveThreshold =
    product.expiryAlertDaysOverride ??
    alertSettings?.expiryAlertDaysThreshold ??
    DEFAULT_EXPIRY_THRESHOLD_DAYS;

  const batch = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    let resolvedVariantId = input.variantId ?? null;
    if (resolvedVariantId) {
      // The variant must be one of this product's
      const variant = await tx.productVariant.findFirst({
        where: { id: resolvedVariantId, productId: input.productId, deletedAt: null },
        select: { id: true },
      });
      if (!variant) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    } else {
      const defaultVariant = await tx.productVariant.findFirst({
        where: { productId: input.productId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      resolvedVariantId = defaultVariant?.id ?? null;
    }

    // Lock the stock row before writing the lot, so a sale at the same time
    // serializes against this instead of racing it (A10)
    const previousQuantity = resolvedVariantId
      ? await lockBatchStockRowData(tx, resolvedVariantId, input.branchId)
      : 0;

    const newBatch = await createBatchData({ ...input, variantId: resolvedVariantId }, tx);

    if (newBatch.variantId) {
      await applyBatchStockDeltaData(tx, {
        variantId: newBatch.variantId,
        branchId: newBatch.branchId,
        batchId: newBatch.id,
        delta: newBatch.quantity,
        previousQuantity,
        reason: BATCH_STOCK_MOVEMENT_REASONS.BATCH_CREATED,
        createdByUserId: input.createdByUserId,
      });
    }

    return newBatch;
  }, STOCK_TRANSACTION_OPTIONS);

  const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

  return { ...batch, expiryStatus };
}
