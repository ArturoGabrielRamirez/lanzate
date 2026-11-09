/**
 * Create Batch Service
 *
 * Validates store/product/branch ownership, creates the batch, adds its units
 * to the stock of its variant × branch (by the difference, with a movement in
 * the history — A10) and returns it with a computed expiryStatus.
 *
 * Used by Vencimientos (create-batch-dialog) and "Agregar lote" in Editar producto.
 *
 * Inside the transaction, in this order (sales-bajo-product-delete-lots-and-batch-lock.md,
 * sales-bajo-stock-lock-order.md): branch FOR KEY SHARE → product FOR KEY SHARE
 * → variant FOR KEY SHARE → stock row FOR UPDATE → lot. Same order as deleting
 * a product (branches → product → variants FOR UPDATE → stock) and archiving a
 * variant (branches → variant FOR UPDATE → stock), so a delete or an archive
 * at the same instant either lands first — and this sees the product or the
 * variant deleted and rejects — or waits for the lot and then sees it (and
 * blocks, since the lot has units). A lot never lands without a variant. The
 * branch goes first like in every stock writer: a transfer or a branch close
 * at the same instant can't deadlock with it. Under that lock the branch is
 * read again: closed in the meantime → BATCH_BRANCH_CLOSED
 * (sales-bajo-sale-branch-locks.md).
 */

import { Prisma } from '@prisma/client';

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
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';

export async function createBatchService(
  input: CreateBatchServiceInput,
): Promise<ProductBatchWithStatus> {
  // Validate product belongs to store
  const product = await prisma.product.findUnique({
    where: { id: input.productId, storeId: input.storeId },
    select: { id: true, tracksExpiry: true, expiryAlertDaysOverride: true, deletedAt: true },
  });

  if (!product) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  if (product.deletedAt) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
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
    // The branch was found open above; re-checked under its lock: a close that
    // committed in between would leave the lot (and its stock) where nobody
    // sees or sells it
    if (!(await lockOpenBranchForStockData(tx, input.branchId))) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED);
    }

    // Re-checked under lock: the read above found it in this store, so a row
    // gone or marked deleted now means it was deleted in the meantime
    const [lockedProduct] = await tx.$queryRaw<{ deleted_at: Date | null }[]>(Prisma.sql`
      SELECT deleted_at FROM products WHERE id = ${input.productId} AND store_id = ${input.storeId} FOR KEY SHARE
    `);
    if (!lockedProduct || lockedProduct.deleted_at) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
    }

    const variantId = await lockBatchVariant(tx, input.productId, input.variantId ?? null);

    // Lock the stock row before writing the lot, so a sale at the same time
    // serializes against this instead of racing it (A10)
    const previousQuantity = await lockBatchStockRowData(tx, variantId, input.branchId);

    const newBatch = await createBatchData({ ...input, variantId }, tx);

    await applyBatchStockDeltaData(tx, {
      variantId,
      branchId: newBatch.branchId,
      batchId: newBatch.id,
      delta: newBatch.quantity,
      previousQuantity,
      reason: BATCH_STOCK_MOVEMENT_REASONS.BATCH_CREATED,
      createdByUserId: input.createdByUserId,
    });

    return newBatch;
  }, STOCK_TRANSACTION_OPTIONS);

  const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

  return { ...batch, expiryStatus };
}

/**
 * The variant the lot goes to, held FOR KEY SHARE until the transaction ends:
 * an archive (FOR UPDATE on the variant) in progress makes this wait, and then
 * it reads the archived row. Without `variantId`, the product's oldest live
 * variant (what "Agregar lote" in Editar producto means). No live variant
 * means a deleted product: rejected, never a lot without a variant.
 */
async function lockBatchVariant(
  tx: PrismaTransactionClient,
  productId: string,
  variantId: string | null,
): Promise<string> {
  if (variantId) {
    // The variant must be one of this product's
    const [variant] = await tx.$queryRaw<{ id: string; deleted_at: Date | null }[]>(Prisma.sql`
      SELECT id, deleted_at FROM product_variants WHERE id = ${variantId} AND product_id = ${productId} FOR KEY SHARE
    `);
    if (!variant) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    if (variant.deleted_at) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
    return variant.id;
  }

  const [defaultVariant] = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT id FROM product_variants
    WHERE product_id = ${productId} AND deleted_at IS NULL
    ORDER BY created_at, id
    LIMIT 1
    FOR KEY SHARE
  `);
  if (!defaultVariant) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
  return defaultVariant.id;
}
