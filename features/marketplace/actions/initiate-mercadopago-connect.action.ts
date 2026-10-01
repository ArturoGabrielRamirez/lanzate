'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages'
import { initiateMercadoPagoConnectService } from '@/features/marketplace/services/initiate-mercadopago-connect.service'
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data'

/**
 * Starts the MercadoPago OAuth Connect flow for a store. Owner-only — same
 * gating as deleteStoreAction, given the financial weight of the connection.
 */
export async function initiateMercadoPagoConnectAction(
  storeId: string
): Promise<ServerResponse<{ authorizationUrl: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const store = await getOwnedStoreByIdData(storeId, dbUser.id)
    if (!store) throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_OWNER)

    const authorizationUrl = await initiateMercadoPagoConnectService(storeId)

    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.CONNECT_URL_CREATED, { authorizationUrl })
  })
}
