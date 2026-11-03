'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { undoOrderHandoverService } from '@/features/sales/services/undo-order-handover.service'
import type { UndoOrderHandoverActionInput } from '@/features/sales/types/order-management.types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * "Deshacer retiro/entrega" (M29 resto): only owner or someone with
 * can_process_refunds or can_manage_store — no new permission flag, the user's
 * call — can undo a PICKED_UP/DELIVERED handover, within 48h.
 */
export async function undoOrderHandoverAction(
  input: UndoOrderHandoverActionInput
): Promise<ServerResponse<{ orderId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)
    if (!input.orderId || !input.fulfillmentId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id)

    const isOwnerOrAdmin =
      accessContext.isOwner || accessContext.permissions.can_process_refunds || accessContext.permissions.can_manage_store
    if (!isOwnerOrAdmin) throw new Error(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_NEEDS_PERMISSION)
    if (!input.reason?.trim()) throw new Error(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_REASON_REQUIRED)

    try {
      await undoOrderHandoverService({
        orderId: input.orderId,
        fulfillmentId: input.fulfillmentId,
        actorUserId: dbUser.id,
        reason: input.reason.trim(),
      })
      revalidatePath(`/[locale]/stores/[subdomain]/orders/${input.orderId}`, 'page')
      return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, { orderId: input.orderId })
    } catch (error) {
      if (error instanceof PosOrderError) return formatError(error.message, error.messageValues)
      throw error
    }
  })
}
