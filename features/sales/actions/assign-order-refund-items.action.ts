'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { assignOrderRefundItemsService } from '@/features/sales/services/assign-order-refund-items.service'
import type { AssignOrderRefundItemsActionInput } from '@/features/sales/types/order-management.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/** Which products came back for a refund made in the MercadoPago panel (A1-MP, phase 3). */
export async function assignOrderRefundItemsAction(
  input: AssignOrderRefundItemsActionInput,
): Promise<ServerResponse<{ orderId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_process_refunds')

    await assignOrderRefundItemsService({
      orderId: input.orderId,
      orderRefundId: input.orderRefundId,
      actorUserId: dbUser.id,
      items: input.items ?? [],
      returnToStock: input.returnToStock ?? false,
      returnBranchId: input.returnBranchId ?? null,
    })

    return formatSuccess(ORDER_SUCCESS_MESSAGES.REFUND_ITEMS_ASSIGNED, { orderId: input.orderId })
  })
}
