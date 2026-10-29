'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getBuyerOrdersData } from '@/features/storefront/orders/data/get-buyer-orders.data'
import { getBuyerOrdersSchema } from '@/features/storefront/orders/schemas/get-buyer-orders.schema'
import type { BuyerOrdersResult, GetBuyerOrdersInput } from '@/features/storefront/types/buyer-orders.types'

/**
 * Get Buyer Orders Action
 *
 * Returns a paginated slice of the signed-in buyer's online orders scoped
 * to a specific store. The buyer always comes from the session — never from
 * the input, since the "Cargar más" button calls this from the browser.
 *
 * @example
 * ```ts
 * const result = await getBuyerOrdersAction({ storeId, page: 2 });
 * if (!result.hasError) {
 *   const { orders, total } = result.payload;
 * }
 * ```
 */
export async function getBuyerOrdersAction(input: GetBuyerOrdersInput): Promise<ServerResponse<BuyerOrdersResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)
    const validated = await getBuyerOrdersSchema.validate(input, { abortEarly: false, stripUnknown: true })
    const result = await getBuyerOrdersData(dbUser.id, validated.storeId, validated.page)
    return formatSuccess('success.buyerOrders.fetched', result)
  })
}
