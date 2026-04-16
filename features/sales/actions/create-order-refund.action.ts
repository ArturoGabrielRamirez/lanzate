'use server'

import { Prisma } from '@prisma/client'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import type { CreateOrderRefundActionInput } from '@/features/sales/types'

export async function createOrderRefundAction(
  input: CreateOrderRefundActionInput
): Promise<ServerResponse<{ orderId: string; refundId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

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

    return formatSuccess(ORDER_SUCCESS_MESSAGES.REFUNDED, {
      orderId: result.order.id,
      refundId: result.refund.id,
    })
  })
}

