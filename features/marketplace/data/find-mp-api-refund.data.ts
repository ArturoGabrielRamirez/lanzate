import { prisma } from '@/lib/prisma'

export async function findMpApiRefundData(orderId: string) {
  return prisma.orderRefund.findFirst({
    where: { orderId, metadata: { path: ['source'], equals: 'mp_api_refund' } },
  })
}
