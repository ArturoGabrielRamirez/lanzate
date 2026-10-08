'use server'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { SALE_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getVariantsStockData } from '@/features/sales/data/get-variants-stock.data'
import { getOwnedStoreByIdData } from '@/features/stores/data'

export async function getVariantsStockAction(
  variantIds: string[],
  branchId: string,
  storeId: string
) {
  return actionWrapper<Record<string, number>>(async () => {
    const { dbUser } = await requireAuth(SALE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id)
    if (!ownedStore) throw new Error(SALE_ERROR_MESSAGES.STORE_REQUIRED)

    const stockMap = await getVariantsStockData(variantIds, branchId)
    return formatSuccess('', stockMap)
  })
}
