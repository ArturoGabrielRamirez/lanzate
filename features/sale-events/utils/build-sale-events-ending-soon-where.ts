import { SALE_EVENT_ENDING_SOON_WINDOW_MS } from '@/features/sale-events/constants/sale-event.constants';
import { SaleEventStatus } from '@/features/sale-events/types';

import type { Prisma } from '@prisma/client';

/**
 * Prisma `where` of the campaigns the banner warns about: the store's ACTIVE campaigns (an
 * archived or paused one is not "running") that already started and whose end date falls between
 * `now` and `now` + 3 days, both included. An ACTIVE campaign that ended before `now` is expired,
 * so it does not match; one without an end date never does.
 */
export function buildSaleEventsEndingSoonWhere(storeId: string, now: Date): Prisma.SaleEventWhereInput {
  return {
    storeId,
    status: SaleEventStatus.ACTIVE,
    startAt: { lte: now },
    endAt: { gte: now, lte: new Date(now.getTime() + SALE_EVENT_ENDING_SOON_WINDOW_MS) },
  };
}
