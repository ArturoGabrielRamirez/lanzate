'use server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getBuyerOrdersData } from '@/features/storefront/orders/data/get-buyer-orders.data'
import { getBuyerOrdersSchema } from '@/features/storefront/orders/schemas/get-buyer-orders.schema'
import type { BuyerOrdersResult } from '@/features/storefront/types/buyer-orders.types'

/**
 * Get Buyer Orders Action
 *
 * Returns a paginated slice of orders for an authenticated buyer scoped
 * to a specific store. Accepts userId, storeId, and an optional 1-indexed
 * page number (defaults to 1).
 *
 * @example
 * ```ts
 * const result = await getBuyerOrdersAction({ userId, storeId, page: 2 });
 * if (!result.hasError) {
 *   const { orders, total } = result.payload;
 * }
 * ```
 */
export async function getBuyerOrdersAction(input: {
  userId: string
  storeId: string
  page?: number
}): Promise<ServerResponse<BuyerOrdersResult>> {
  return actionWrapper(async () => {
    const validated = await getBuyerOrdersSchema.validate(input, { abortEarly: false })
    const result = await getBuyerOrdersData(validated.userId, validated.storeId, validated.page)
    return formatSuccess('success.buyerOrders.fetched', result)
  })
}
