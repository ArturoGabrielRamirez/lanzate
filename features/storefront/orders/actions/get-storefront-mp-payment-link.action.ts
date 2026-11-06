'use server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { GUEST_ORDER_ERROR_MESSAGES, STOREFRONT_MP_SUCCESS_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { getStorefrontMpPaymentLinkSchema } from '@/features/storefront/orders/schemas/storefront-mp-payment.schema'
import {
  getStorefrontMpPaymentLinkService,
  isStorefrontMpLinkError,
} from '@/features/storefront/orders/services/get-storefront-mp-payment-link.service'
import { guardStorefrontMpActionService } from '@/features/storefront/orders/services/guard-storefront-mp-action.service'
import type { StorefrontMpPaymentLink } from '@/features/storefront/orders/types/storefront-mp-payment.types'

/**
 * "Pagar con Mercado Pago" (checkout and order page, block 2). Public on
 * purpose — guests have no session; the order id is the key and every check
 * lives in getStorefrontMpPaymentLinkService. Bots and too many calls from one
 * IP are turned away first: it may create a preference with the store's
 * Mercado Pago token (A5).
 */
export async function getStorefrontMpPaymentLinkAction(input: {
  orderId: string
  subdomain: string
}): Promise<ServerResponse<StorefrontMpPaymentLink>> {
  return actionWrapper(async () => {
    const blocked = await guardStorefrontMpActionService('storefront-mp-link')
    if (blocked) return formatError(blocked)

    const { orderId, subdomain } = await getStorefrontMpPaymentLinkSchema.validate(input, { abortEarly: false, stripUnknown: true })
    try {
      const link = await getStorefrontMpPaymentLinkService(orderId, subdomain)
      return formatSuccess(STOREFRONT_MP_SUCCESS_MESSAGES.LINK_READY, link)
    } catch (error) {
      if (isStorefrontMpLinkError(error)) return formatError(error.message)
      console.error('[storefront-mp] payment link failed:', error)
      return formatError(GUEST_ORDER_ERROR_MESSAGES.MP_PREFERENCE_FAILED)
    }
  })
}
