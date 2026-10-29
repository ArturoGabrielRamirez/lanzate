import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Find Recorded MP Refund Data
 *
 * The SUCCEEDED refund already recorded for a MercadoPago-side refund of this
 * payment — written either by processMpRefundService (`source: mp_api_refund`)
 * or by the payment webhook (`source: mp_webhook`). Refunds recorded by hand in
 * the order detail (cash handed back, no source) don't count: they never moved
 * money at MercadoPago.
 *
 * Call it after lockOrderForUpdateData, so a refund recorded by a concurrent
 * request (double click, webhook arriving at the same time) is visible.
 */
export async function findRecordedMpRefundData(tx: PrismaTransactionClient, orderPaymentId: string) {
  return tx.orderRefund.findFirst({
    where: {
      orderPaymentId,
      status: 'SUCCEEDED',
      OR: [
        { metadata: { path: ['source'], equals: 'mp_api_refund' } },
        { metadata: { path: ['source'], equals: 'mp_webhook' } },
      ],
    },
  })
}
