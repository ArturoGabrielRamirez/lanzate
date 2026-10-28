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
      // Only the payments that stand: a voided or replaced payment (method
      // changed) no longer describes the sale (point 13)
      payments: {
        where: { status: 'CAPTURED' },
        orderBy: { createdAt: 'asc' },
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
    paymentMethods: [...new Set(o.payments.map((p) => p.method))],
    createdAt: o.createdAt.toISOString(),
  }))
}
