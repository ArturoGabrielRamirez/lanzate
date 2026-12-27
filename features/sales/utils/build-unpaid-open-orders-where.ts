import { OrderLifecycleStatus, OrderPaymentStatus } from '@prisma/client';

import type { Prisma } from '@prisma/client';

/**
 * Prisma `where` of the orders the banner warns about: the store's orders that are still OPEN
 * (not completed, quoted or cancelled) and have not received any payment (UNPAID, a partial
 * payment is not counted). The banner's action filters the list with the same two values.
 */
export function buildUnpaidOpenOrdersWhere(storeId: string): Prisma.OrderWhereInput {
  return {
    storeId,
    lifecycleStatus: OrderLifecycleStatus.OPEN,
    paymentStatus: OrderPaymentStatus.UNPAID,
  };
}
