import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * The refund Lanzate asked MercadoPago for and hasn't heard back about yet
 * (A1-MP). There's at most one per payment: a new one is refused while it's
 * in flight. Call it after lockOrderForUpdateData.
 */
export async function findPendingMpApiRefundData(tx: PrismaTransactionClient, orderPaymentId: string) {
  return tx.orderRefund.findFirst({
    where: { orderPaymentId, status: 'PENDING', idempotencyKey: { not: null } },
    orderBy: { createdAt: 'asc' },
  })
}
