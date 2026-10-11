'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getLastOrdersForDrawerData } from '@/features/sales/data/get-last-orders-for-drawer.data'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function getPosLastOrdersForDrawerAction(storeId: string): Promise<ServerResponse<PosLastOrderDrawerRow[]>> {
  return actionWrapper<PosLastOrderDrawerRow[]>(async () => {
    const { dbUser } = await requireAuth()
    await requireStoreAccessForAction(storeId, dbUser.id)
    const result = await getLastOrdersForDrawerData(storeId)
    return formatSuccess('sales.lastOrders.fetched', result)
  })
}
