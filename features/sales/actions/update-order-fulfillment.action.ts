'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import type { UpdateOrderFulfillmentActionInput } from '@/features/sales/types'

export async function updateOrderFulfillmentAction(
  input: UpdateOrderFulfillmentActionInput
): Promise<ServerResponse<{ fulfillmentId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    if (!input.fulfillmentId) throw new Error('Fulfillment ID is required')

    const subStatusCount = [
      input.deliveryStatus,
      input.pickupStatus,
      input.digitalStatus,
    ].filter(Boolean).length

    if (subStatusCount !== 1) {
      throw new Error('Exactly one sub-status field must be provided')
    }

    await updateOrderFulfillmentService({
      ...input,
      actorUserId: dbUser.id,
    })

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, { fulfillmentId: input.fulfillmentId })
  })
}
