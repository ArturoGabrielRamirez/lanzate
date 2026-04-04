'use server'

import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getLastOrdersByStoreData } from '@/features/sales/data/get-last-orders-by-store.data'
import type { PosLastOrder } from '@/features/sales/types/pos.types'

export async function getLastOrdersAction(storeId: string) {
  return actionWrapper<PosLastOrder[]>(async () => {
    const result = await getLastOrdersByStoreData(storeId)
    return formatSuccess('sales.lastOrders.fetched', result)
  })
}
