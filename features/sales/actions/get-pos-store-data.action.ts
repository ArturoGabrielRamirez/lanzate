'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { SALE_ERROR_MESSAGES, SALE_SUCCESS_MESSAGES } from '@/features/sales/constants'
import { getPosStoreDataSchema, type GetPosStoreDataInput } from '@/features/sales/schemas/pos-startup.schema'
import { loadPosStoreSections } from '@/features/sales/services/get-pos-store-data.service'
import type { PosStoreData } from '@/features/sales/types/pos-startup.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Get POS Store Data Action
 *
 * The parts of a store the POS needs (branches, cash shift, checkout settings, next
 * sale number, and, only when asked for with a `branchId`, the branch's payment methods): for a
 * store change, a branches retry, refreshing the sale number, or preloading the checkout data.
 * Read-only. Access: owner or employee with `can_create_orders`; without it the whole
 * action fails (no parts), unlike the startup, which skips to the next store.
 */
export async function getPosStoreDataAction(
  input: Pick<GetPosStoreDataInput, 'storeId'> & Partial<GetPosStoreDataInput>,
): Promise<ServerResponse<PosStoreData>> {
  return actionWrapper<PosStoreData>(async () => {
    const { dbUser } = await requireAuth(SALE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = await getPosStoreDataSchema.validate(input, { abortEarly: false, stripUnknown: true })

    const accessContext = await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    const result = await loadPosStoreSections(accessContext, dbUser.id, data.sections, data.localShiftReference, data.branchId)

    return formatSuccess(SALE_SUCCESS_MESSAGES.STORES_LOADED, result)
  })
}
