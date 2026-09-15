import { prisma } from '@/features/core';

const DEFAULT_THRESHOLD_DAYS = 30;

export async function getExpiryAlertCountData(storeId: string): Promise<number> {
  const alertSettings = await prisma.storeAlertSettings.findUnique({
    where: { storeId },
    select: { expiryAlertDaysThreshold: true },
  });

  const thresholdDays = alertSettings?.expiryAlertDaysThreshold ?? DEFAULT_THRESHOLD_DAYS;

  const thresholdDate = new Date();
  thresholdDate.setDate(thresholdDate.getDate() + thresholdDays);
  thresholdDate.setHours(23, 59, 59, 999);

  return prisma.productBatch.count({
    where: {
      storeId,
      quantity: { gt: 0 },
      expiryDate: { lte: thresholdDate },
    },
  });
}
