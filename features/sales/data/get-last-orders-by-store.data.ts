import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types'
import { POS_LAST_ORDERS_COUNT } from '@/features/sales/constants/pos'
import type { PosLastOrder } from '@/features/sales/types/pos.types'
import { buildPosOrdersWhere } from '@/features/sales/utils/build-pos-orders-where'
import { prisma } from '@/lib/prisma'

/**
 * The POS's "últimas órdenes" widget: the last few orders of the scope the
 * server decided (cash registers §6.1). Without a shift, the whole store as
 * before (no day cut: the widget never had one); with a shift, its sales.
 */
export async function getLastOrdersByStoreData(
  storeId: string,
  scope: PosOrdersScope = { kind: 'store' },
): Promise<PosLastOrder[]> {
  const orders = await prisma.order.findMany({
    where: buildPosOrdersWhere(storeId, scope, null),
    orderBy: { createdAt: 'desc' },
    take: POS_LAST_ORDERS_COUNT,
    select: {
      id: true,
      saleNumber: true,
      customerName: true,
      total: true,
      currency: true,
      lifecycleStatus: true,
      paymentStatus: true,
      channel: true,
      createdAt: true,
      _count: { select: { items: true } },
    },
  })

  return orders.map((o) => ({
    id: o.id,
    saleNumber: o.saleNumber,
    customerName: o.customerName,
    total: o.total.toNumber(),
    currency: o.currency,
    lifecycleStatus: o.lifecycleStatus,
    paymentStatus: o.paymentStatus,
    channel: o.channel,
    itemCount: o._count.items,
    createdAt: o.createdAt.toISOString(),
  }))
}
