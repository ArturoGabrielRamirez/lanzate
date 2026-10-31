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
 * Offline replays (`offline`, M7 + M8) — `at` is the moment of the sale:
 * dates must cover `at` and the campaign must already exist then (createdAt <= at);
 * then either it is still ACTIVE and running at `offline.now`, or the till
 * applied it (`offline.honoredEventIds`, whatever its status now). The
 * resolver narrows the honored ones to the lines that cited them.
 *
 * Ordered by createdAt so the price rule's tie-break is deterministic.
 */

import { prisma } from '@/features/core';
import { SaleEventDiscountType, SaleEventStatus } from '@/features/sale-events/types';
import type { ResolveEffectivePricesOptions, RunningEventForPricing } from '@/features/sale-events/types';

export async function getRunningEventsForStoreData(
  storeId: string,
  { at = new Date(), tx, offline }: ResolveEffectivePricesOptions = {},
): Promise<RunningEventForPricing[]> {
  const client = tx ?? prisma;

  const datesCover = (moment: Date) => ({
    startAt: { lte: moment },
    OR: [{ endAt: null }, { endAt: { gt: moment } }],
  });

  return client.saleEvent.findMany({
    where: offline
      ? {
          storeId,
          discountType: { not: SaleEventDiscountType.COMBO_PRICE },
          createdAt: { lte: at },
          AND: [
            datesCover(at),
            {
              OR: [
                { status: SaleEventStatus.ACTIVE, ...datesCover(offline.now) },
                { id: { in: offline.honoredEventIds } },
              ],
            },
          ],
        }
      : {
          storeId,
          status: SaleEventStatus.ACTIVE,
          discountType: { not: SaleEventDiscountType.COMBO_PRICE },
          ...datesCover(at),
        },
    include: {
      saleEventProducts: { select: { productId: true } },
      saleEventVariants: { select: { variantId: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
}
