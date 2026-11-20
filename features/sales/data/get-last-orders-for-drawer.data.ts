import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'
import { buildPosOrdersWhere, startOfArgentineToday } from '@/features/sales/utils/build-pos-orders-where'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { prisma } from '@/lib/prisma'

/**
 * The POS's "Últimas ventas" drawer (cash registers §6.1, S1, R-11): up to 15
 * orders of the scope the server decided (`getPosOrdersScopeData`). Without a
 * shift, today's orders of the whole store, counted from Argentina's
 * midnight; with one, the shift's sales. Each sale with its own amount and
 * never a sum, so a blind close shows nothing it should not.
 */
export async function getLastOrdersForDrawerData(
  storeId: string,
  scope: PosOrdersScope = { kind: 'store' },
): Promise<PosLastOrderDrawerRow[]> {
  const orders = await prisma.order.findMany({
    where: buildPosOrdersWhere(storeId, scope, startOfArgentineToday()),
    orderBy: { createdAt: 'desc' },
    take: 15,
    select: {
      id: true,
      saleNumber: true,
      total: true,
      currency: true,
      lifecycleStatus: true,
      paymentStatus: true,
      createdAt: true,
      // Only the payments that stand: a voided or replaced payment (method
      // changed) no longer describes the sale (point 13)
      payments: {
        where: { status: 'CAPTURED' },
        orderBy: { createdAt: 'asc' },
        select: { method: true, customKey: true, methodLabel: true },
      },
    },
  })

  return orders.map((o) => ({
    id: o.id,
    saleNumber: o.saleNumber,
    total: o.total.toNumber(),
    currency: o.currency,
    lifecycleStatus: o.lifecycleStatus,
    paymentStatus: o.paymentStatus,
    // By key, so two custom "Otro" methods count as two (sales-bajo-custom-method-surcharge.md)
    paymentMethods: [...new Set(o.payments.map((p) => paymentMethodKey(p)))],
    customMethodLabels: Object.fromEntries(
      o.payments.filter((p) => p.customKey && p.methodLabel).map((p) => [p.customKey as string, p.methodLabel as string]),
    ),
    createdAt: o.createdAt.toISOString(),
  }))
}
