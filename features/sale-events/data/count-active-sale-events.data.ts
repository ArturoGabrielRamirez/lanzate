/**
 * Count Active Sale Events Data Function
 *
 * Counts events that are truly RUNNING (not SCHEDULED or EXPIRED).
 * Used by the admin dashboard chip and getStoreDetailAction.
 */

import { prisma } from '@/features/core';
import { SaleEventStatus } from '@/features/sale-events/types';

export async function countActiveSaleEventsData(storeId: string): Promise<number> {
  const now = new Date();

  return prisma.saleEvent.count({
    where: {
      storeId,
      status: SaleEventStatus.ACTIVE,
      startAt: { lte: now },
      OR: [{ endAt: null }, { endAt: { gt: now } }],
    },
  });
}
