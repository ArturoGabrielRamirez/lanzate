'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { reconcileOrderMpPaymentsService } from '@/features/sales/services/reconcile-order-mp-payments.service'
import { isTransientError } from '@/features/sales/utils/is-transient-error'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * "Verificar pago" on the order detail (block 1, audit C3): asks MercadoPago
 * for this order's payments now and applies them with the same rules as the
 * webhook, for when the notification never arrived.
 */
export async function verifyOrderMpPaymentAction(input: { orderId: string }): Promise<ServerResponse<{ paid: boolean }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)
    if (!input.orderId) throw new Error('Order ID is required')

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    const connection = await getStoreMpConnectionData(storeId)
    if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
      return formatError(ORDER_ERROR_MESSAGES.MP_NOT_CONNECTED)
    }

    try {
      const { paid } = await reconcileOrderMpPaymentsService(input.orderId, connection)
      revalidatePath(`/[locale]/stores/[subdomain]/orders/${input.orderId}`, 'page')
      return formatSuccess(paid ? ORDER_SUCCESS_MESSAGES.MP_PAYMENT_VERIFIED : ORDER_SUCCESS_MESSAGES.MP_PAYMENT_STILL_PENDING, { paid })
    } catch (error) {
      if (isTransientError(error)) return formatError(ORDER_ERROR_MESSAGES.MP_UNAVAILABLE)
      throw error
    }
  })
}
