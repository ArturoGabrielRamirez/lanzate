import { PaymentRefund } from 'mercadopago'

import { findCapturedMpOrderPaymentData } from '@/features/marketplace/data/find-captured-mp-order-payment.data'
import { findMpApiRefundData } from '@/features/marketplace/data/find-mp-api-refund.data'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import { prisma } from '@/lib/prisma'

export async function processMpRefundService(orderId: string, storeId: string): Promise<{ mpRefundId: string }> {
  const payment = await findCapturedMpOrderPaymentData(orderId)
  if (!payment?.mpPaymentId) throw new Error('NO_MP_PAYMENT')

  const existingRefund = await findMpApiRefundData(orderId)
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

  await createOrderRefundData(prisma, {
    orderId,
    orderPaymentId: payment.id,
    amount: payment.amount,
    currency: payment.currency,
    reason: 'mp_api_refund',
    metadata: { source: 'mp_api_refund', mpRefundId },
  })

  return { mpRefundId }
}
