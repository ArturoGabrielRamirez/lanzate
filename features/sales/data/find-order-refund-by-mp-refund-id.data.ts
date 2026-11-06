import type { PrismaTransactionClient } from '@/features/global/types'

/** The refund already recorded for MercadoPago's refund `mpRefundId`, by the API refund or the webhook (A1-MP). */
export async function findOrderRefundByMpRefundIdData(tx: PrismaTransactionClient, mpRefundId: string) {
  return tx.orderRefund.findUnique({ where: { mpRefundId } })
}
