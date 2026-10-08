import { prisma } from '@/features/core';
import { DEFAULT_ALERT_BADGE_THRESHOLD_DAYS } from '@/features/product-expiry/constants';

export async function getExpiryAlertCountData(
  storeId: string,
): Promise<{ nearExpiry: number; expired: number }> {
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

  const [nearExpiry, expired] = await Promise.all([
    prisma.productBatch.count({
      where: { storeId, quantity: { gt: 0 }, expiryDate: { gt: now, lte: thresholdDate } },
    }),
    prisma.productBatch.count({
      where: { storeId, quantity: { gt: 0 }, expiryDate: { lte: now } },
    }),
  ]);

  return { nearExpiry, expired };
}
