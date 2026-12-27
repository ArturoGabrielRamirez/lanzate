'use server'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { SALE_ERROR_MESSAGES } from '@/features/sales/constants'
import { getTopProductsByStoreData } from '@/features/sales/data/get-top-products-by-store.data'
import type { PosTopProduct } from '@/features/sales/types/pos.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function getTopProductsAction(storeId: string) {
  return actionWrapper<PosTopProduct[]>(async () => {
    const { dbUser } = await requireAuth(SALE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    // Any access to the store (same as the last orders drawer): the ranking is sales data of that store.
    await requireStoreAccessForAction(storeId, dbUser.id)

    const result = await getTopProductsByStoreData(storeId)
    return formatSuccess('sales.topProducts.fetched', result)
  })
}
