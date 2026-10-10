'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import type { UpdateOrderFulfillmentActionInput } from '@/features/sales/types/order-management.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Update Order Fulfillment Action
 * 
 * Server action to handle fulfillment status transitions and tracking info updates.
 */
export async function updateOrderFulfillmentAction(
  orderId: string,
  input: UpdateOrderFulfillmentActionInput
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    await updateOrderFulfillmentService({
      ...input,
      orderId,
      actorUserId: dbUser.id
    })

    revalidatePath(`/[locale]/stores/[subdomain]/orders/${orderId}`, 'page')
    
    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, null)
  })
}
