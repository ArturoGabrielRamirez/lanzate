'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages'
import { getMercadoPagoConnectionStatusService } from '@/features/marketplace/services/get-mercadopago-connection-status.service'
import type { StoreMpConnectionSummary } from '@/features/marketplace/types/marketplace.types'
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data'


/** Owner-only — reads (and, if CONNECTED, live-refreshes) a store's MercadoPago connection status. */
export async function getMercadoPagoConnectionStatusAction(
  storeId: string
): Promise<ServerResponse<StoreMpConnectionSummary>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const store = await getOwnedStoreByIdData(storeId, dbUser.id)
    if (!store) throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_OWNER)

    const status = await getMercadoPagoConnectionStatusService(storeId)

    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.STATUS_FETCHED, status)
  })
}
