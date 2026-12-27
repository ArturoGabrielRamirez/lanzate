'use server'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { SALE_ERROR_MESSAGES, SALE_SUCCESS_MESSAGES } from '@/features/sales/constants'
import { getLastSaleNumberData } from '@/features/sales/data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Get Last Sale Number Action
 *
 * Returns the next sale number for a given store.
 * Today the startup reads the number (`getPosStoreDataAction`); this action has no client callers.
 *
 * @param storeId - The ID of the selected store
 * @returns ServerResponse with the next sale number
 */
export async function getLastSaleNumberAction(storeId: string) {
  return actionWrapper<number>(async () => {
    if (!storeId) {
      throw new Error(SALE_ERROR_MESSAGES.STORE_REQUIRED)
    }

    const { dbUser } = await requireAuth(SALE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    // Whoever reaches the sale number is selling: same control as the POS store list.
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')

    const nextNumber = await getLastSaleNumberData(storeId)

    return formatSuccess(SALE_SUCCESS_MESSAGES.SALE_NUMBER_LOADED, nextNumber)
  })
}
