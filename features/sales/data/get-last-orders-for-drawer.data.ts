import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'
import { prisma } from '@/lib/prisma'

export async function getLastOrdersForDrawerData(storeId: string): Promise<PosLastOrderDrawerRow[]> {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const orders = await prisma.order.findMany({
    where: { storeId, createdAt: { gte: startOfToday } },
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
      payments: {
        orderBy: { createdAt: 'asc' },
        take: 1,
        select: { method: true },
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
    paymentMethod: o.payments[0]?.method ?? null,
    createdAt: o.createdAt.toISOString(),
  }))
}
