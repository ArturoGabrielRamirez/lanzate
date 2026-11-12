'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import type { AddOrderPaymentActionInput, AddOrderPaymentResult } from '@/features/sales/types/order-creation.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function addOrderPaymentAction(
  input: AddOrderPaymentActionInput
): Promise<ServerResponse<AddOrderPaymentResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    if (!input.orderId) throw new Error('Order ID is required')
    if (!input.payments || input.payments.length === 0) {
      throw new Error('At least one payment is required')
    }
    for (const p of input.payments) {
      if (p.amount <= 0) throw new Error('Payment amount must be greater than 0')
    }

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    const result = await addOrderPaymentService(dbUser.id, storeId, {
      orderId: input.orderId,
      // Only what a manual payment carries — the custom "Otro" method's key included
      // (sales-bajo-custom-method-surcharge.md); anything else from the client is dropped
      payments: input.payments.map((p) => ({
        method: p.method,
        amount: p.amount,
        ...(typeof p.customKey === 'string' && p.customKey ? { customKey: p.customKey } : {}),
      })),
      reference: input.reference,
      confirmExpiredVariantIds: Array.isArray(input.confirmExpiredVariantIds)
        ? input.confirmExpiredVariantIds.filter((id): id is string => typeof id === 'string')
        : undefined,
      // Cash registers (§4.9): the collector's shift is resolved with this
      cashActor: getCashActorContext(accessContext),
    })
    revalidatePath(`/[locale]/stores/[subdomain]/orders/${input.orderId}`, 'page')
    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, result)
  })
}
