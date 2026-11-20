'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { CHANGEABLE_PAYMENT_METHOD_VALUES } from '@/features/sales/constants/payment-methods'
import { getOrderStoreIdData } from '@/features/sales/data'
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service'
import type { ChangeOrderPaymentMethodInput } from '@/features/sales/types/order-management.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function changeOrderPaymentMethodAction(input: ChangeOrderPaymentMethodInput) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    if (!input.orderId) throw new Error('Order ID is required')
    if (!input.paymentId) throw new Error('Payment ID is required')
    if (!input.newMethod || !(CHANGEABLE_PAYMENT_METHOD_VALUES as readonly string[]).includes(input.newMethod)) {
      throw new Error(`Invalid payment method: ${input.newMethod}`)
    }
    if (input.newCustomKey !== undefined && (typeof input.newCustomKey !== 'string' || input.newMethod !== 'OTHER')) {
      throw new Error('A custom payment method key only goes with OTHER')
    }

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    const result = await changeOrderPaymentMethodService(dbUser.id, storeId, {
      orderId: input.orderId,
      paymentId: input.paymentId,
      newMethod: input.newMethod,
      ...(input.newCustomKey ? { newCustomKey: input.newCustomKey } : {}),
      reason: typeof input.reason === 'string' ? input.reason.trim().slice(0, 500) : undefined,
      // Cash registers (§4.9): who may change a payment of a shift (R6) comes
      // from the access context, never from what the client sends
      cashActor: getCashActorContext(accessContext),
    })

    revalidatePath(`/[locale]/stores/[subdomain]/orders/${input.orderId}`, 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, result)
  })
}
