'use server'

import { revalidatePath } from 'next/cache'
import * as yup from 'yup'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { resendDigitalLinkService } from '@/features/sales/services/resend-digital-link.service'
import type { ResendDigitalLinkActionInput } from '@/features/sales/types/order-management.types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

const resendDigitalLinkSchema = yup.object({
  email: yup.string().trim().email(ORDER_ERROR_MESSAGES.DIGITAL_EMAIL_INVALID).required(ORDER_ERROR_MESSAGES.DIGITAL_EMAIL_INVALID),
})

/**
 * Resend Digital Link Action (sales-digital-delivery-plan.md, fase 6)
 *
 * "Reenviar link" on a digital delivery — same permission as moving a
 * fulfillment (can_update_orders). See resendDigitalLinkService.
 */
export async function resendDigitalLinkAction(
  orderId: string,
  input: ResendDigitalLinkActionInput,
): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    const { email } = await resendDigitalLinkSchema.validate(input, { stripUnknown: true })
    try {
      await resendDigitalLinkService({ orderId, email, actorUserId: dbUser.id })
    } catch (error) {
      if (error instanceof PosOrderError) return formatError(error.message, error.messageValues)
      throw error
    }

    revalidatePath(`/[locale]/stores/[subdomain]/orders/${orderId}`, 'page')
    return formatSuccess(ORDER_SUCCESS_MESSAGES.DIGITAL_LINK_SENT, null)
  })
}
