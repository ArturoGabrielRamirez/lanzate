import { buildUnpaidOpenOrdersWhere } from '@/features/sales/utils/build-unpaid-open-orders-where';
import { prisma } from '@/lib/prisma';

/**
 * Counts the open orders of a store that are still unpaid (see `buildUnpaidOpenOrdersWhere` for
 * the exact criterion). It feeds the info banner of the orders list.
 */
export async function countUnpaidOpenOrdersData(storeId: string): Promise<number> {
  return prisma.order.count({ where: buildUnpaidOpenOrdersWhere(storeId) });
}
