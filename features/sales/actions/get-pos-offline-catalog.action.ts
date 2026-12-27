'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { posOfflineCatalogSchema } from '@/features/sales/schemas/pos-offline-catalog.schema'
import type { PosOfflineCatalogInput } from '@/features/sales/schemas/pos-offline-catalog.schema'
import { getPosOfflineCatalogService } from '@/features/sales/services/get-pos-offline-catalog.service'
import type { PosOfflineCatalogPage } from '@/features/sales/types/pos-offline-catalog.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Get POS Offline Catalog Action
 *
 * One page of the sellable catalog of a store, to save it on the device for the offline POS. Same permission and
 * order as `searchPosProductsAction`: a session, then `can_create_orders` in the store. Read only; never returns
 * the cost of a variant.
 */
export async function getPosOfflineCatalogAction(
  input: { storeId: string; cursor?: string | null; limit?: number },
): Promise<ServerResponse<PosOfflineCatalogPage>> {
  return actionWrapper<PosOfflineCatalogPage>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = (await posOfflineCatalogSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    })) as PosOfflineCatalogInput

    await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    const page = await getPosOfflineCatalogService({
      storeId: data.storeId,
      cursor: data.cursor ?? null,
      limit: data.limit,
    })
    return formatSuccess('success.order.fetched', page)
  })
}
