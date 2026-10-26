/**
 * Get Running Events For Store Data Function
 *
 * Fetches all campaigns of a store that are running at `at` (default: now),
 * in a single query. Used by the price resolver and the storefront promotions section.
 *
 * "Running" means: ACTIVE status, startAt <= at, (endAt IS NULL OR endAt > at).
 * COMBO_PRICE campaigns are excluded — combos are disabled until bundle
 * proration exists, so they must neither price items nor be advertised.
 *
 * Ordered by createdAt so the price rule's tie-break is deterministic.
 */

import { prisma } from '@/features/core';
import { SaleEventDiscountType, SaleEventStatus } from '@/features/sale-events/types';
import type { ResolveEffectivePricesOptions, RunningEventForPricing } from '@/features/sale-events/types';

export async function getRunningEventsForStoreData(
  storeId: string,
  { at = new Date(), tx }: ResolveEffectivePricesOptions = {},
): Promise<RunningEventForPricing[]> {
  const client = tx ?? prisma;

  return client.saleEvent.findMany({
    where: {
      storeId,
      status: SaleEventStatus.ACTIVE,
      discountType: { not: SaleEventDiscountType.COMBO_PRICE },
      startAt: { lte: at },
      OR: [{ endAt: null }, { endAt: { gt: at } }],
    },
    include: {
      saleEventProducts: { select: { productId: true } },
      saleEventVariants: { select: { variantId: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
}
