'use server'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data/get-order-store-id.data'
import { getRefundReturnBranchOptionsData } from '@/features/sales/data/refund-return-branch.data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

/**
 * Whether a refund of this order has to ask where its units go back (bloque 5,
 * M12: the sale's branch is archived), with the live branches and the one to
 * suggest. Same gate as refunding.
 */
export async function getRefundReturnBranchOptionsAction(orderId: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_process_refunds')

    const options = await getRefundReturnBranchOptionsData(prisma, orderId, storeId)
    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, options)
  })
}
