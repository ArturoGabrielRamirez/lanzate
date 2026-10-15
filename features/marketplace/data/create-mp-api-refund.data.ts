import { prisma } from '@/lib/prisma'
import type { CreateMpApiRefundInput } from '@/features/marketplace/types/marketplace.types'

export async function createMpApiRefundData(input: CreateMpApiRefundInput) {
  return prisma.orderRefund.create({
    data: {
      orderId: input.orderId,
      orderPaymentId: input.orderPaymentId,
      amount: input.amount,
      currency: input.currency,
      reason: 'mp_api_refund',
      status: 'SUCCEEDED',
      processedAt: new Date(),
      metadata: { source: 'mp_api_refund', mpRefundId: input.mpRefundId },
    },
  })
}
