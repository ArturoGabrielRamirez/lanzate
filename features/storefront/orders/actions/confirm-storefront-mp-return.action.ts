'use server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { GUEST_ORDER_ERROR_MESSAGES, STOREFRONT_MP_SUCCESS_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { confirmStorefrontMpReturnSchema } from '@/features/storefront/orders/schemas/storefront-mp-payment.schema'
import { confirmStorefrontMpReturnService } from '@/features/storefront/orders/services/confirm-storefront-mp-return.service'
import { guardStorefrontMpActionService } from '@/features/storefront/orders/services/guard-storefront-mp-action.service'
import type { StorefrontMpReturnResult } from '@/features/storefront/orders/types/storefront-mp-payment.types'

/**
 * Called once by the order page when Mercado Pago sends the buyer back with
 * `payment_id` (block 2). Public like the order page; it can only apply a
 * payment Mercado Pago confirms for this very order. Bots and too many calls
 * from one IP are turned away first: each check asks Mercado Pago with the
 * store's token (A5).
 */
export async function confirmStorefrontMpReturnAction(input: {
  orderId: string
  subdomain: string
  paymentId: string
}): Promise<ServerResponse<StorefrontMpReturnResult>> {
  return actionWrapper(async () => {
    const blocked = await guardStorefrontMpActionService('storefront-mp-return')
    if (blocked) return formatError(blocked)

    const { orderId, subdomain, paymentId } = await confirmStorefrontMpReturnSchema.validate(input, { abortEarly: false, stripUnknown: true })
    try {
      const result = await confirmStorefrontMpReturnService(orderId, subdomain, paymentId)
      return formatSuccess(STOREFRONT_MP_SUCCESS_MESSAGES.RETURN_CHECKED, result)
    } catch (error) {
      console.error('[storefront-mp] return check failed:', error instanceof Error ? error.message : error)
      return formatError(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
    }
  })
}
