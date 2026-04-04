import { prisma } from '@/lib/prisma'

import type { OrderPayment } from '@prisma/client'


export async function findPendingMpOrderPaymentData(
  orderId: string
): Promise<OrderPayment | null> {
  return prisma.orderPayment.findFirst({
    where: { orderId, method: 'MERCADOPAGO', status: 'PENDING' },
  })
}
