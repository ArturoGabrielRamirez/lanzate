'use server'

import { Prisma } from '@prisma/client'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { processMpRefundService } from '@/features/marketplace/services/process-mp-refund.service'
import type { ProcessMpRefundActionInput, ProcessMpRefundResult } from '@/features/marketplace/types/marketplace.types'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function processMpRefundAction(
  input: ProcessMpRefundActionInput,
): Promise<ServerResponse<ProcessMpRefundResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_process_refunds')

    const result = await processMpRefundService(input.orderId, storeId, {
      reason: input.reason,
      orderPaymentId: input.orderPaymentId ?? null,
      amount: input.amount != null ? new Prisma.Decimal(input.amount) : undefined,
      items: input.items ?? [],
      returnToStock: input.returnToStock ?? false,
      returnBranchId: input.returnBranchId ?? null,
      actorUserId: dbUser.id,
    })

    return formatSuccess(ORDER_SUCCESS_MESSAGES.REFUNDED, result)
  })
}
