import { prisma } from '@/features/core';
import { DEFAULT_ALERT_BADGE_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import type { StoreNotificationsData } from '@/features/stores/types/notifications.types';

export async function getStoreNotificationsData(storeId: string): Promise<StoreNotificationsData> {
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

  const [nearExpiryCount, expiredCount, pendingCreditCount, openOrderCount] = await Promise.all([
    prisma.productBatch.count({
      where: { storeId, quantity: { gt: 0 }, expiryDate: { gt: now, lte: thresholdDate } },
    }),
    prisma.productBatch.count({
      where: { storeId, quantity: { gt: 0 }, expiryDate: { lte: now } },
    }),
    prisma.productBatch.count({
      where: { storeId, holdStatus: 'PENDING_CREDIT' },
    }),
    prisma.order.count({
      where: { storeId, lifecycleStatus: 'OPEN', channel: { not: 'POS' } },
    }),
  ]);

  return {
    nearExpiryCount,
    expiredCount,
    pendingCreditCount,
    openOrderCount,
    totalCount: nearExpiryCount + expiredCount + pendingCreditCount + openOrderCount,
  };
}
