'use server'

import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getTopProductsByStoreData } from '@/features/sales/data/get-top-products-by-store.data'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

export async function getTopProductsAction(storeId: string) {
  return actionWrapper<PosTopProduct[]>(async () => {
    const result = await getTopProductsByStoreData(storeId)
    return formatSuccess('sales.topProducts.fetched', result)
  })
}
