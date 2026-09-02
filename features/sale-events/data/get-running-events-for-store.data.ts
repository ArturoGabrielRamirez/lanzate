/**
 * Get Running Events For Store Data Function
 *
 * Fetches all currently-running events for a store in a single query.
 * Used by the storefront enrichment to avoid N+1 per variant.
 *
 * "Running" means: ACTIVE status, startAt <= now, (endAt IS NULL OR endAt > now)
 */

import { prisma } from '@/features/core';
import { SaleEventStatus } from '@/features/sale-events/types';
import type { Prisma } from '@prisma/client';

export type RunningEventForPricing = Prisma.SaleEventGetPayload<{
  include: {
    saleEventProducts: { select: { productId: true } };
    bundle: {
      include: { items: { select: { productId: true } } };
    };
  };
}>;

export async function getRunningEventsForStoreData(
  storeId: string,
): Promise<RunningEventForPricing[]> {
  const now = new Date();

  return prisma.saleEvent.findMany({
    where: {
      storeId,
      status: SaleEventStatus.ACTIVE,
      startAt: { lte: now },
      OR: [{ endAt: null }, { endAt: { gt: now } }],
    },
    include: {
      saleEventProducts: { select: { productId: true } },
      bundle: {
        include: { items: { select: { productId: true } } },
      },
    },
  });
}
