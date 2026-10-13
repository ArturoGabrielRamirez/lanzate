'use server'

import { requireAuth } from '@/features/auth/utils'
import { getSubscriptionByUserIdData } from '@/features/billing/data'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages'
import { getMercadoPagoConnectionStatusService } from '@/features/marketplace/services/get-mercadopago-connection-status.service'
import type { MpConnectSectionData } from '@/features/marketplace/types/marketplace.types'
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data'

/** Returns the MP connection status and the owner's plan in a single auth-gated call. */
export async function getMpConnectSectionDataAction(
  storeId: string
): Promise<ServerResponse<MpConnectSectionData>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const store = await getOwnedStoreByIdData(storeId, dbUser.id)
    if (!store) throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_OWNER)

    const [status, subscription] = await Promise.all([
      getMercadoPagoConnectionStatusService(storeId),
      getSubscriptionByUserIdData(dbUser.id),
    ])

    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.STATUS_FETCHED, {
      status,
      accountType: subscription?.accountType ?? 'FREE',
    })
  })
}
