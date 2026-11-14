'use server'

import { requireAuth } from '@/features/auth/utils'
import { getPosOrdersScopeData } from '@/features/cash-registers/data/get-pos-orders-scope.data'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getLastOrdersByStoreData } from '@/features/sales/data/get-last-orders-by-store.data'
import type { PosLastOrder } from '@/features/sales/types/pos.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/** The POS widget's orders, with the same server-side scope as the drawer (cash registers §6.1). */
export async function getLastOrdersAction(storeId: string) {
  return actionWrapper<PosLastOrder[]>(async () => {
    const { dbUser } = await requireAuth()
    await requireStoreAccessForAction(storeId, dbUser.id)
    const scope = await getPosOrdersScopeData(storeId, dbUser.id)
    const result = await getLastOrdersByStoreData(storeId, scope)
    return formatSuccess('sales.lastOrders.fetched', result)
  })
}
