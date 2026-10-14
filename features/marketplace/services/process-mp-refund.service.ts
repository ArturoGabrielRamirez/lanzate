import { PaymentRefund } from 'mercadopago'

import { prisma } from '@/lib/prisma'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'

export async function processMpRefundService(orderId: string, storeId: string): Promise<{ mpRefundId: string }> {
  const payment = await prisma.orderPayment.findFirst({
    where: { orderId, method: 'MERCADOPAGO', status: 'CAPTURED', mpPaymentId: { not: null } },
  })
  if (!payment?.mpPaymentId) throw new Error('NO_MP_PAYMENT')

  const existingRefund = await prisma.orderRefund.findFirst({
    where: { orderId, metadata: { path: ['source'], equals: 'mp_api_refund' } },
  })
  if (existingRefund?.status === 'SUCCEEDED') throw new Error('ALREADY_REFUNDED')

  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error('NO_CONNECTION')
  }
  const accessToken = decryptToken(connection.accessTokenEncrypted)
  const config = getMercadoPagoConfigForToken(accessToken)

  const refundResult = await new PaymentRefund(config).create({
    payment_id: Number(payment.mpPaymentId),
    body: {},
  })

  const mpRefundId = String((refundResult as { id?: number }).id ?? '')

  await prisma.orderRefund.create({
    data: {
      orderId,
      orderPaymentId: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      status: 'SUCCEEDED',
      reason: 'mp_api_refund',
      processedAt: new Date(),
      metadata: { source: 'mp_api_refund', mpRefundId },
    },
  })

  return { mpRefundId }
}
