'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { getGlobalBuyerOrdersData } from '@/features/auth/data/get-global-buyer-orders.data'
import type { PaginatedGlobalOrders } from '@/features/auth/types'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'

/**
 * Get Global Buyer Orders Action
 *
 * Returns a paginated slice of orders for the authenticated buyer across all stores.
 * Sorted by updatedAt desc so recently-claimed orders surface at the top.
 *
 * @param page     - 1-based page number (default: 1)
 * @param pageSize - Orders per page (default: 10)
 */
export async function getGlobalBuyerOrdersAction(
  page = 1,
  pageSize = 10,
): Promise<ServerResponse<PaginatedGlobalOrders>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth()
    const data = await getGlobalBuyerOrdersData(dbUser.id, page, pageSize)
    return formatSuccess('success.orders.fetched', data)
  })
}
