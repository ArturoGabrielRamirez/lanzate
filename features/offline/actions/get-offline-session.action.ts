'use server'

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getOfflineSessionService } from '@/features/offline/services/get-offline-session.service'
import type { OfflineSessionData } from '@/features/offline/types/offline-storage.types'
import { SALE_SUCCESS_MESSAGES } from '@/features/sales/constants'

/**
 * Get Offline Session Action
 *
 * Who the person is and the stores they can enter, to be saved on the device and revalidated when the network
 * returns. Needs only a session; access to each store is decided by the service. Read only.
 */
export async function getOfflineSessionAction(): Promise<ServerResponse<OfflineSessionData>> {
  return actionWrapper<OfflineSessionData>(async () => {
    const { authUser, dbUser } = await requireAuth(AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const session = await getOfflineSessionService({
      dbUserId: dbUser.id,
      authUserId: authUser.id,
      email: dbUser.email,
    })

    return formatSuccess(SALE_SUCCESS_MESSAGES.STORES_LOADED, session)
  })
}
