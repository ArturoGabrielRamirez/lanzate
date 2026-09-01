'use server'

import { revalidatePath } from 'next/cache'
import * as yup from 'yup'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { unclaimOrderData } from '@/features/sales/data/unclaim-order.data'
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service'

const unclaimOrderSchema = yup.object({
  orderId: yup.string().required('errors.order.orderIdRequired'),
  subdomain: yup.string().required('errors.order.storeRequired'),
})

/**
 * Unclaim Order Action
 *
 * Resets a claimed order's userId back to null so the correct buyer can
 * re-claim it on their next login. Scoped to the admin's own store to prevent
 * cross-store tampering.
 *
 * Flow:
 * 1. Require a valid auth session
 * 2. Require store access (owner or employee of the target store)
 * 3. Run a store-scoped update setting userId = null
 * 4. Revalidate the order detail page so admins see the updated state
 */
export async function unclaimOrderAction(input: {
  orderId: string
  subdomain: string
}): Promise<ServerResponse<{ orderId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const validated = await unclaimOrderSchema.validate(input, { abortEarly: true })

    const accessContext = await requireStoreAccess(validated.subdomain, dbUser.id)

    await unclaimOrderData(validated.orderId, accessContext.store.id)

    revalidatePath(`/[locale]/stores/${validated.subdomain}/orders/${validated.orderId}`, 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, { orderId: validated.orderId })
  })
}
