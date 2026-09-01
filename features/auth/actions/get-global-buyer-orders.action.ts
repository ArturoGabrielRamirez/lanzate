'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { getGlobalBuyerOrdersData } from '@/features/auth/data/get-global-buyer-orders.data'
import type { GlobalBuyerOrder } from '@/features/auth/types'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'

/**
 * Get Global Buyer Orders Action
 *
 * Returns all orders for the authenticated buyer across all stores.
 * Includes store.name in each row so the buyer can identify the merchant.
 *
 * Used by the global /my-orders page to populate the cross-store order list.
 */
export async function getGlobalBuyerOrdersAction(): Promise<ServerResponse<GlobalBuyerOrder[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth()
    const orders = await getGlobalBuyerOrdersData(dbUser.id)
    return formatSuccess('success.orders.fetched', orders)
  })
}
