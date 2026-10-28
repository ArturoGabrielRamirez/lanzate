'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service'
import type { VoidOrderPaymentInput } from '@/features/sales/types/order-management.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function voidOrderPaymentAction(input: VoidOrderPaymentInput) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    if (!input.orderId) throw new Error('Order ID is required')
    if (!input.paymentId) throw new Error('Payment ID is required')

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_process_refunds')

    const result = await voidOrderPaymentService(dbUser.id, storeId, input)

    revalidatePath(`/[locale]/stores/[subdomain]/orders/${input.orderId}`, 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, result)
  })
}
