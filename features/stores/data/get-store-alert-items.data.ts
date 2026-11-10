import { prisma } from '@/features/core';
import { classifyStoreBatchAlertsService } from '@/features/product-expiry/services/classify-store-batch-alerts.service';
import type { ClassifiedBatchAlert } from '@/features/product-expiry/types';
import type { StoreAlertItem } from '@/features/stores/types/notifications.types';

// How many of each alert type to show in the popover — a display cap only,
// not a classification cap: classifyStoreBatchAlertsService itself has no
// row limit, so this never hides a batch that should have escalated to a
// more severe status just because an older one took its slot.
const ITEMS_PER_ALERT_TYPE = 10;

/**
 * Individual batch alerts (near-expiry/expired/pending credit), excluding
 * whatever this user already dismissed for that specific (batch, alertType)
 * pair, capped at ITEMS_PER_ALERT_TYPE per type for display.
 */
export async function getStoreAlertItemsData(storeId: string, userId: string): Promise<StoreAlertItem[]> {
  const [{ expired, nearExpiry }, dismissed, pendingCreditBatches] = await Promise.all([
    classifyStoreBatchAlertsService(storeId),
    prisma.storeAlertDismissal.findMany({
      where: { userId, storeId },
      select: { batchId: true, alertType: true },
    }),
    prisma.productBatch.findMany({
      where: { storeId, holdStatus: 'PENDING_CREDIT' },
      // Not filtered by product.deletedAt on purpose: a pending credit is money owed, never hidden
      // (and deleting a product with one is blocked anyway)
      select: { id: true, batchCode: true, quantity: true, expiryDate: true, product: { select: { name: true, status: true } } },
      orderBy: { updatedAt: 'desc' },
      take: ITEMS_PER_ALERT_TYPE,
    }),
  ]);

  const dismissedSet = new Set(dismissed.map((d) => `${d.batchId}:${d.alertType}`));

  const toItem = (batch: ClassifiedBatchAlert, alertType: StoreAlertItem['alertType']): StoreAlertItem => ({
    id: batch.id,
    alertType,
    productName: batch.productName,
    productStatus: batch.productStatus,
    batchCode: batch.batchCode,
    expiryDate: batch.expiryDate,
    quantity: batch.quantity,
  });

  const pendingCreditItems: StoreAlertItem[] = pendingCreditBatches.map((b) => ({
    id: b.id,
    alertType: 'PENDING_CREDIT',
    productName: b.product.name,
    productStatus: b.product.status,
    batchCode: b.batchCode,
    expiryDate: b.expiryDate,
    quantity: b.quantity,
  }));

  const items = [
    ...expired.slice(0, ITEMS_PER_ALERT_TYPE).map((b) => toItem(b, 'EXPIRED')),
    ...pendingCreditItems,
    ...nearExpiry.slice(0, ITEMS_PER_ALERT_TYPE).map((b) => toItem(b, 'NEAR_EXPIRY')),
  ];

  return items.filter((item) => !dismissedSet.has(`${item.id}:${item.alertType}`));
}
