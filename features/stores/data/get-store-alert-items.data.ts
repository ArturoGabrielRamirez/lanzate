import { prisma } from '@/features/core';
import { DEFAULT_ALERT_BADGE_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import type { StoreAlertItem } from '@/features/stores/types/notifications.types';

const ITEMS_PER_ALERT_TYPE = 10;

/**
 * Individual batch alerts (near-expiry/expired/pending credit), excluding
 * whatever this user already dismissed for that specific (batch, alertType)
 * pair. Capped at ITEMS_PER_ALERT_TYPE per type so the popover never shows
 * an unbounded list — a store with more than that has a bigger operational
 * problem than this badge can surface anyway.
 */
export async function getStoreAlertItemsData(storeId: string, userId: string): Promise<StoreAlertItem[]> {
  const alertSettings = await prisma.storeAlertSettings.findUnique({
    where: { storeId },
    select: { expiryAlertDaysThreshold: true },
  });

  const thresholdDays = alertSettings?.expiryAlertDaysThreshold ?? DEFAULT_ALERT_BADGE_THRESHOLD_DAYS;

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const thresholdDate = new Date();
  thresholdDate.setDate(thresholdDate.getDate() + thresholdDays);
  thresholdDate.setHours(23, 59, 59, 999);

  const [dismissed, expiredBatches, pendingCreditBatches, nearExpiryBatches] = await Promise.all([
    prisma.storeAlertDismissal.findMany({
      where: { userId, storeId },
      select: { batchId: true, alertType: true },
    }),
    prisma.productBatch.findMany({
      where: { storeId, quantity: { gt: 0 }, expiryDate: { lte: now } },
      select: { id: true, batchCode: true, quantity: true, expiryDate: true, product: { select: { name: true } } },
      orderBy: { expiryDate: 'asc' },
      take: ITEMS_PER_ALERT_TYPE,
    }),
    prisma.productBatch.findMany({
      where: { storeId, holdStatus: 'PENDING_CREDIT' },
      select: { id: true, batchCode: true, quantity: true, expiryDate: true, product: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      take: ITEMS_PER_ALERT_TYPE,
    }),
    prisma.productBatch.findMany({
      where: { storeId, quantity: { gt: 0 }, expiryDate: { gt: now, lte: thresholdDate } },
      select: { id: true, batchCode: true, quantity: true, expiryDate: true, product: { select: { name: true } } },
      orderBy: { expiryDate: 'asc' },
      take: ITEMS_PER_ALERT_TYPE,
    }),
  ]);

  const dismissedSet = new Set(dismissed.map((d) => `${d.batchId}:${d.alertType}`));

  const toItem = (
    batch: { id: string; batchCode: string | null; quantity: number; expiryDate: Date; product: { name: string } },
    alertType: StoreAlertItem['alertType'],
  ): StoreAlertItem => ({
    id: batch.id,
    alertType,
    productName: batch.product.name,
    batchCode: batch.batchCode,
    expiryDate: batch.expiryDate,
    quantity: batch.quantity,
  });

  const items = [
    ...expiredBatches.map((b) => toItem(b, 'EXPIRED')),
    ...pendingCreditBatches.map((b) => toItem(b, 'PENDING_CREDIT')),
    ...nearExpiryBatches.map((b) => toItem(b, 'NEAR_EXPIRY')),
  ];

  return items.filter((item) => !dismissedSet.has(`${item.id}:${item.alertType}`));
}
