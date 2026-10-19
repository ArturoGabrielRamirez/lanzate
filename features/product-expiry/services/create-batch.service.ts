/**
 * Create Batch Service
 *
 * Validates store/product/branch ownership, creates the batch,
 * and returns it with a computed expiryStatus.
 */

import { Prisma } from '@prisma/client';

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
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
    if (!resolvedVariantId) {
      const defaultVariant = await tx.productVariant.findFirst({
        where: { productId: input.productId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      resolvedVariantId = defaultVariant?.id ?? null;
    }

    const newBatch = await createBatchData({ ...input, variantId: resolvedVariantId }, tx);

    // Sync VariantInventory to reflect the new batch quantity
    if (newBatch.variantId) {
      // Lock the VariantInventory row before reading the batch aggregate so this
      // transaction serializes against any concurrent sale/batch operation on the
      // same variant+branch instead of overwriting it with a stale SUM
      // (docs/inventory-batches-expiry.md hallazgo 2).
      await tx.$executeRaw(
        Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${newBatch.variantId} AND branch_id = ${newBatch.branchId} FOR UPDATE`,
      );

      const { _sum } = await tx.productBatch.aggregate({
        where: { variantId: newBatch.variantId, branchId: newBatch.branchId, quantity: { gt: 0 } },
        _sum: { quantity: true },
      });
      await tx.variantInventory.upsert({
        where: { variantId_branchId: { variantId: newBatch.variantId, branchId: newBatch.branchId } },
        update: { quantity: _sum.quantity ?? 0 },
        create: { variantId: newBatch.variantId, branchId: newBatch.branchId, quantity: _sum.quantity ?? 0 },
      });
    }

    return newBatch;
  });

  const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

  return { ...batch, expiryStatus };
}
