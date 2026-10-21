'use server'

import { Prisma } from '@prisma/client'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import type { CreateOrderRefundActionInput } from '@/features/sales/types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function createOrderRefundAction(
  input: CreateOrderRefundActionInput
): Promise<ServerResponse<{ orderId: string; refundId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_process_refunds')

    const result = await createOrderRefundService({
      orderId: input.orderId,
      amount: new Prisma.Decimal(input.amount),
      reason: input.reason,
      actorUserId: dbUser.id,
      orderPaymentId: input.orderPaymentId,
      // Use provided stockReturnMode or default to 'NONE' if not specified
      stockReturnMode: input.stockReturnMode ?? 'NONE',
      itemIds: input.itemIds,
    })

    fireNotification({
      storeId,
      type: 'REFUND_PROCESSED',
      payload: {
        orderId: result.order.id,
        orderNumber: String(result.order.saleNumber),
        amount: input.amount,
      },
      permission: 'can_process_refunds',
      excludeUserId: dbUser.id,
    })

    return formatSuccess(ORDER_SUCCESS_MESSAGES.REFUNDED, {
      orderId: result.order.id,
      refundId: result.refund.id,
    })
  })
}

