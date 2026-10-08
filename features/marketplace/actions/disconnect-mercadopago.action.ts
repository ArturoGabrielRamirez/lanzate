'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages'
import { disconnectMercadoPagoService } from '@/features/marketplace/services/disconnect-mercadopago.service'
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data'

/** Owner-only — disconnects a store's MercadoPago account. */
export async function disconnectMercadoPagoAction(storeId: string): Promise<ServerResponse<null>> {
  return actionWrapper<null>(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const store = await getOwnedStoreByIdData(storeId, dbUser.id)
    if (!store) throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_OWNER)

    await disconnectMercadoPagoService(storeId)

    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.DISCONNECTED, null)
  })
}
