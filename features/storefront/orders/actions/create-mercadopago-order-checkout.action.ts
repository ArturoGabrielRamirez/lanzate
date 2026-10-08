'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { createMercadoPagoOrderCheckoutService } from '@/features/storefront/orders/services/create-mercadopago-order-checkout.service'

export async function createMercadoPagoOrderCheckoutAction(
  orderId: string
): Promise<ServerResponse<string>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const result = await createMercadoPagoOrderCheckoutService(orderId, dbUser.id)

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CHECKOUT_CREATED, result.checkoutUrl)
  })
}
