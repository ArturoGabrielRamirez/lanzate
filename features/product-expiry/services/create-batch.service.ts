/**
 * Create Batch Service
 *
 * Validates store/product/branch ownership, creates the batch,
 * and returns it with a computed expiryStatus.
 */

import { prisma } from '@/features/core';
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
    select: { id: true, expiryAlertDaysOverride: true },
  });

  if (!product) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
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

  const batch = await createBatchData(input);

  const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

  return { ...batch, expiryStatus };
}
