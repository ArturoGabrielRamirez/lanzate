import { buildSaleEventsEndingSoonWhere } from '@/features/sale-events/utils/build-sale-events-ending-soon-where';
import { prisma } from '@/lib/prisma';

/**
 * Counts the active campaigns of a store that end within the next 3 days (see
 * `buildSaleEventsEndingSoonWhere` for the exact criterion). It feeds the warning banner of the
 * campaigns list. `now` is injectable for tests.
 */
export async function countSaleEventsEndingSoonData(storeId: string, now: Date = new Date()): Promise<number> {
  return prisma.saleEvent.count({ where: buildSaleEventsEndingSoonWhere(storeId, now) });
}
