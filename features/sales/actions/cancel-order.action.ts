'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import type { CancelOrderActionInput } from '@/features/sales/types/order-creation.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function cancelOrderAction(
  input: CancelOrderActionInput
): Promise<ServerResponse<{ orderId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    const order = await cancelOrderService({
      orderId: input.orderId,
      cancelledByUserId: dbUser.id,
      reasonCode: input.reasonCode,
      reasonText: input.reasonText,
      stockReturnMode: input.stockReturnMode,
      itemIds: input.itemIds,
    })

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CANCELLED, { orderId: order.id })
  })
}

