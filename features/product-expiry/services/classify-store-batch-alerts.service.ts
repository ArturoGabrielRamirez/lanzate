import { prisma } from '@/features/core';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import type { ClassifiedBatchAlert, ClassifiedStoreBatchAlerts } from '@/features/product-expiry/types';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

/**
 * Classifies every active (quantity > 0) batch of a store as EXPIRED or
 * NEAR_EXPIRY, resolving each batch's own effective threshold
 * (product.expiryAlertDaysOverride ?? store setting ?? DEFAULT_EXPIRY_THRESHOLD_DAYS)
 * — same resolution order as get-batches-by-store.service.ts /
 * get-batches-by-product.service.ts. No row cap: unlike a popover display
 * list, callers of this function (a badge count, an alert list) need an
 * exact classification, not an approximation.
 *
 * A lot of an archived (or draft) product still counts: it isn't sold, but
 * its units are real and expire, so someone has to reactivate the product or
 * write the lot off — `productStatus` lets the bell tag it. A deleted product
 * (`deletedAt`) is left out, like everywhere else in the panel; deleting one
 * with lots holding units is blocked, so this only covers old data
 * (agent-os/audits/sales-bajo-archived-product-lots.md).
 */
export async function classifyStoreBatchAlertsService(storeId: string): Promise<ClassifiedStoreBatchAlerts> {
  const [alertSettings, batches] = await Promise.all([
    prisma.storeAlertSettings.findUnique({
      where: { storeId },
      select: { expiryAlertDaysThreshold: true },
    }),
    prisma.productBatch.findMany({
      where: { storeId, quantity: { gt: 0 }, product: { deletedAt: null } },
      select: {
        id: true,
        batchCode: true,
        quantity: true,
        expiryDate: true,
        product: { select: { name: true, status: true, expiryAlertDaysOverride: true } },
      },
      orderBy: { expiryDate: 'asc' },
    }),
  ]);

  const storeThreshold = alertSettings?.expiryAlertDaysThreshold ?? DEFAULT_EXPIRY_THRESHOLD_DAYS;

  const expired: ClassifiedBatchAlert[] = [];
  const nearExpiry: ClassifiedBatchAlert[] = [];

  for (const batch of batches) {
    const effectiveThreshold = batch.product.expiryAlertDaysOverride ?? storeThreshold;
    const status = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);
    if (status === 'OK') continue;

    const item: ClassifiedBatchAlert = {
      id: batch.id,
      batchCode: batch.batchCode,
      quantity: batch.quantity,
      expiryDate: batch.expiryDate,
      productName: batch.product.name,
      productStatus: batch.product.status,
    };
    (status === 'EXPIRED' ? expired : nearExpiry).push(item);
  }

  return { expired, nearExpiry };
}
