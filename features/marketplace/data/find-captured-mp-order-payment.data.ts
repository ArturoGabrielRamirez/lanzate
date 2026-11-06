import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

/**
 * A captured MercadoPago payment of the order. With `orderPaymentId`, that one
 * (a sale paid with two MP payments refunds the one picked); without it, the
 * first one.
 */
export async function findCapturedMpOrderPaymentData(tx: Tx, orderId: string, orderPaymentId?: string | null) {
  return tx.orderPayment.findFirst({
    where: {
      orderId,
      method: 'MERCADOPAGO',
      status: 'CAPTURED',
      mpPaymentId: { not: null },
      ...(orderPaymentId ? { id: orderPaymentId } : {}),
    },
    orderBy: { createdAt: 'asc' },
  })
}
