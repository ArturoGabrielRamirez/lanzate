import type { CreateMpOrderPaymentInput } from '@/features/storefront/orders/types/create-mercadopago-order-checkout.types'
import { prisma } from '@/lib/prisma'

import type { OrderPayment } from '@prisma/client'

export async function createMpOrderPaymentData(
  input: CreateMpOrderPaymentInput
): Promise<OrderPayment> {
  return prisma.orderPayment.create({
    data: {
      orderId: input.orderId,
      method: 'MERCADOPAGO',
      provider: 'MERCADOPAGO',
      status: 'PENDING',
      amount: input.amount,
      surchargeAmount: input.surchargeAmount,
      currency: input.currency,
      mpPreferenceId: input.mpPreferenceId,
      mpExternalReference: input.mpExternalReference,
      mpStatus: 'pending',
      metadata: { checkoutUrl: input.checkoutUrl },
    },
  })
}
