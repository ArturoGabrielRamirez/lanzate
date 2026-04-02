import type { Prisma } from '@prisma/client'

export interface CreateMercadoPagoOrderCheckoutResult {
  checkoutUrl: string
  orderPaymentId: string
  mpPreferenceId: string
}

export type CreateMpOrderPaymentInput = {
  orderId: string
  amount: Prisma.Decimal
  currency: string
  mpPreferenceId: string
  mpExternalReference: string
  checkoutUrl: string
}
