'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { revokeDigitalAccessService } from '@/features/sales/services/revoke-digital-access.service'
import type { RevokeDigitalAccessActionInput } from '@/features/sales/types/order-management.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Revoke Digital Access Action (M29 resto, opción b)
 *
 * "Revocar acceso" on a digital fulfillment already AVAILABLE/DELIVERED (its
 * terminal, COMPLETED state) — same permission as moving any other
 * fulfillment (can_update_orders). Doesn't reopen the order (business
 * decision, 2026-11-04): see revoke-digital-access.service.ts.
 */
export async function revokeDigitalAccessAction(
  orderId: string,
  input: RevokeDigitalAccessActionInput
): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    await revokeDigitalAccessService({
      orderId,
      fulfillmentId: input.fulfillmentId,
      actorUserId: dbUser.id,
    })

    revalidatePath(`/[locale]/stores/[subdomain]/orders/${orderId}`, 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, null)
  })
}
