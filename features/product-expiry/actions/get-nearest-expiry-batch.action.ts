'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getNearestExpiryBatchData } from '@/features/product-expiry/data/get-nearest-expiry-batch.data';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';
import { prisma } from '@/features/core';
import type { ExpiryStatus } from '@/features/product-expiry/types';

const DEFAULT_EXPIRY_THRESHOLD = 7;

export interface NearestExpiryBatchResult {
  expiryStatus: ExpiryStatus;
  expiryDate: string;
} | null;

export async function getNearestExpiryBatchAction(params: {
  variantId: string;
  branchId: string;
  storeId: string;
}) {
  return actionWrapper(async () => {
    const { variantId, branchId, storeId } = params;

    const batch = await getNearestExpiryBatchData({ variantId, branchId });

    if (!batch) {
      return formatSuccess('success.productExpiry.noBatch', null);
    }

    // Resolve effective threshold
    const [variant, alertSettings] = await Promise.all([
      prisma.productVariant.findUnique({
        where: { id: variantId },
        select: { product: { select: { expiryAlertDaysOverride: true } } },
      }),
      prisma.storeAlertSettings.findUnique({
        where: { storeId },
        select: { expiryAlertDaysThreshold: true },
      }),
    ]);

    const effectiveThreshold =
      variant?.product.expiryAlertDaysOverride ??
      alertSettings?.expiryAlertDaysThreshold ??
      DEFAULT_EXPIRY_THRESHOLD;

    const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

    return formatSuccess('success.productExpiry.nearestBatch', {
      expiryStatus,
      expiryDate: batch.expiryDate.toISOString(),
    });
  });
}
