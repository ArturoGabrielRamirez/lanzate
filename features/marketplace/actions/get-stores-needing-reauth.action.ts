'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { findStoresNeedingReauthData } from '@/features/marketplace/data/find-stores-needing-reauth.data'
import type { StoreNeedingReauth } from '@/features/marketplace/data/find-stores-needing-reauth.data'

export async function getStoresNeedingReauthAction(): Promise<ServerResponse<StoreNeedingReauth[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth()
    const stores = await findStoresNeedingReauthData(dbUser.id)
    return formatSuccess('ok', stores)
  })
}
