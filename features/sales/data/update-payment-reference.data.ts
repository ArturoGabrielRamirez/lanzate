import { prisma } from '@/lib/prisma'

/**
 * Writes a `reference` string (e.g. transaction ID) into the metadata of the
 * most-recently-created CAPTURED payments for an order.
 *
 * `paymentCount` limits the update to the batch just added in this session,
 * preventing reference from leaking onto older payments of the same order.
 */
export async function updatePaymentReferenceData(
  orderId: string,
  paymentCount: number,
  reference: string
): Promise<void> {
  const recentPayments = await prisma.orderPayment.findMany({
    where: { orderId, status: 'CAPTURED' },
    select: { id: true, metadata: true },
    orderBy: { createdAt: 'desc' },
    take: paymentCount,
  })

  for (const payment of recentPayments) {
    const existingMeta = (payment.metadata as Record<string, unknown>) ?? {}
    await prisma.orderPayment.update({
      where: { id: payment.id },
      data: { metadata: { ...existingMeta, reference } },
    })
  }
}
