'use server'

import { requireAuth } from '@/features/auth/utils'
import { getPosOrdersScopeData } from '@/features/cash-registers/data/get-pos-orders-scope.data'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getLastOrdersForDrawerData } from '@/features/sales/data/get-last-orders-for-drawer.data'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * The POS drawer's orders. The scope (the viewer's own open shift, or the
 * whole store) is decided here from who is asking (cash registers §6.1, S1):
 * the screen sends no shift id.
 */
export async function getPosLastOrdersForDrawerAction(storeId: string): Promise<ServerResponse<PosLastOrderDrawerRow[]>> {
  return actionWrapper<PosLastOrderDrawerRow[]>(async () => {
    const { dbUser } = await requireAuth()
    await requireStoreAccessForAction(storeId, dbUser.id)
    const scope = await getPosOrdersScopeData(storeId, dbUser.id)
    const result = await getLastOrdersForDrawerData(storeId, scope)
    return formatSuccess('sales.lastOrders.fetched', result)
  })
}
