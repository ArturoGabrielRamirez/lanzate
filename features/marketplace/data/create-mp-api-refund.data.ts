import { prisma } from '@/lib/prisma'
import type { CreateMpApiRefundInput } from '@/features/marketplace/types/marketplace.types'

export async function createMpApiRefundData(
  input: CreateMpApiRefundInput,
  status: 'SUCCEEDED' | 'FAILED' = 'SUCCEEDED',
) {
  return prisma.orderRefund.create({
    data: {
      orderId: input.orderId,
      orderPaymentId: input.orderPaymentId,
      amount: input.amount,
      currency: input.currency,
      reason: 'mp_api_refund',
      status,
      processedAt: status === 'SUCCEEDED' ? new Date() : null,
      metadata: { source: 'mp_api_refund', mpRefundId: input.mpRefundId },
    },
  })
}
