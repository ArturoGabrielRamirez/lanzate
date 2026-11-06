'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { reopenCancelledOrderService } from '@/features/sales/services/reopen-cancelled-order.service'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/** "Reactivar pedido" on the order detail (M23). */
export async function reopenCancelledOrderAction(input: { orderId: string }): Promise<ServerResponse<{ paid: boolean }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)
    if (!input.orderId) throw new Error('Order ID is required')

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    try {
      const { paid } = await reopenCancelledOrderService(input.orderId, storeId, dbUser.id)
      revalidatePath(`/[locale]/stores/[subdomain]/orders/${input.orderId}`, 'page')
      return formatSuccess(ORDER_SUCCESS_MESSAGES.REOPENED, { paid })
    } catch (error) {
      if (error instanceof PosOrderError) return formatError(error.message, error.messageValues)
      throw error
    }
  })
}
