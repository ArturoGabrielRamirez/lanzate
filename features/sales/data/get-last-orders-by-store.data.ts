import { POS_LAST_ORDERS_COUNT } from '@/features/sales/constants/pos'
import type { PosLastOrder } from '@/features/sales/types/pos.types'
import { prisma } from '@/lib/prisma'

export async function getLastOrdersByStoreData(storeId: string): Promise<PosLastOrder[]> {
  const orders = await prisma.order.findMany({
    where: { storeId },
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
