import { prisma } from '@/features/core';

import type { StoreAlertType } from '@prisma/client';

export async function upsertStoreAlertDismissalData(
  storeId: string,
  userId: string,
  batchId: string,
  alertType: StoreAlertType,
): Promise<void> {
  await prisma.storeAlertDismissal.upsert({
    where: { userId_batchId_alertType: { userId, batchId, alertType } },
    create: { userId, storeId, batchId, alertType },
    update: { dismissedAt: new Date() },
  });
}
