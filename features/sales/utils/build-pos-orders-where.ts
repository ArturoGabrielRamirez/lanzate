import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types'
import { formatDateInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone'

import type { Prisma } from '@prisma/client'

/**
 * Midnight of today in Argentina, as a UTC instant (R-11). The server runs in
 * UTC: `setHours(0, 0, 0, 0)` there meant 21:00 of the day before in
 * Argentina, and after 21:00 it already jumped to the next day.
 */
export function startOfArgentineToday(now: Date = new Date()): Date {
  return startOfDayInTimeZone(formatDateInTimeZone(now))
}

/**
 * The `where` of the POS's "últimas ventas" for a scope (spec §6.1, S1):
 * - `store`: every order of the store, from every branch, as before; `since`
 *   cuts it at a moment (the drawer passes today's Argentine midnight, the
 *   widget nothing);
 * - `shift`: the orders with a payment of the shift (any status: the sale
 *   went through that drawer) or created by its cashier since it was opened
 *   (a sale left unpaid has no payment). `since` does not apply: the shift is
 *   the window, also when it started yesterday.
 */
export function buildPosOrdersWhere(
  storeId: string,
  scope: PosOrdersScope,
  since: Date | null,
): Prisma.OrderWhereInput {
  if (scope.kind === 'shift') {
    return {
      storeId,
      OR: [
        { payments: { some: { cashShiftId: scope.shiftId } } },
        { createdByUserId: scope.cashierUserId, createdAt: { gte: scope.openedAt } },
      ],
    }
  }
  return since ? { storeId, createdAt: { gte: since } } : { storeId }
}
