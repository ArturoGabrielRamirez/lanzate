'use server';

import { prisma } from '@/features/core';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { getNearestExpiryBatchData } from '@/features/product-expiry/data/get-nearest-expiry-batch.data';
import type { NearestExpiryBatchResult } from '@/features/product-expiry/types';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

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
      DEFAULT_EXPIRY_THRESHOLD_DAYS;

    const expiryStatus = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);

    return formatSuccess('success.productExpiry.nearestBatch', {
      expiryStatus,
      expiryDate: batch.expiryDate.toISOString(),
    });
  });
}
