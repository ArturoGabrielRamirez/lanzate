import { prisma } from '@/lib/prisma'

export async function findCapturedMpOrderPaymentData(orderId: string) {
  return prisma.orderPayment.findFirst({
    where: { orderId, method: 'MERCADOPAGO', status: 'CAPTURED', mpPaymentId: { not: null } },
  })
}
