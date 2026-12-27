'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { searchPosProductsSchema } from '@/features/sales/schemas/pos-search.schema'
import type { SearchPosProductsInput } from '@/features/sales/schemas/pos-search.schema'
import { searchPosProductsService } from '@/features/sales/services/search-pos-products.service'
import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Search POS Products Action
 *
 * One request for the POS search: active products matching the text, with
 * campaign price and sellable stock. Display only — the sale re-checks. Needs
 * a session with permission to sell in the store (no access = error; the
 * client shows an empty list).
 */
export async function searchPosProductsAction(
  input: { storeId: string; branchId?: string | null; query: string },
): Promise<ServerResponse<PosSearchProduct[]>> {
  return actionWrapper<PosSearchProduct[]>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = (await searchPosProductsSchema.validate(input, { abortEarly: false, stripUnknown: true })) as SearchPosProductsInput

    await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    const products = await searchPosProductsService({ storeId: data.storeId, branchId: data.branchId ?? null, query: data.query })
    return formatSuccess('success.order.fetched', products)
  })
}
