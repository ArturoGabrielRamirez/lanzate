/**
 * Create Batch Service
 *
 * Validates store/product/branch ownership, creates the batch,
 * and returns it with a computed expiryStatus.
 */

import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';
import type { ProductBatchWithStatus } from '@/features/product-expiry/types';

export interface CreateBatchServiceInput {
  storeId: string;
  productId: string;
  variantId?: string | null;
  branchId: string;
  batchCode?: string | null;
  quantity: number;
  expiryDate: Date;
  receivedAt: Date;
}

const DEFAULT_EXPIRY_THRESHOLD = 7;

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
    where: { id: input.branchId, storeId: input.storeId },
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
    DEFAULT_EXPIRY_THRESHOLD;

  const batch = await createBatchData(input);

  const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

  return { ...batch, expiryStatus };
}
