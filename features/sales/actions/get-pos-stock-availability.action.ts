'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { findActiveStoreBranchData } from '@/features/sales/data/find-active-store-branch.data'
import { getStockAvailabilityBatchData } from '@/features/sales/data/get-stock-availability-batch.data'
import { getPosStockAvailabilitySchema } from '@/features/sales/schemas/pos-cart-preview.schema'
import type { GetPosStockAvailabilityInput, PosStockAvailability } from '@/features/sales/types/order-stock.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

/**
 * Get POS Stock Availability Action
 *
 * What the POS can sell of each variant at the branch (search results, cart,
 * branch change): stock minus other orders' reservations and held lots, with
 * expired units apart — sellable only with the cashier's confirmation
 * (point 11). Display only; the sale re-checks under lock. Requires permission
 * to sell in the store (employees too — this used to be owner-only).
 */
export async function getPosStockAvailabilityAction(
  input: GetPosStockAvailabilityInput,
): Promise<ServerResponse<Record<string, PosStockAvailability>>> {
  return actionWrapper<Record<string, PosStockAvailability>>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = (await getPosStockAvailabilitySchema.validate(input, { abortEarly: false, stripUnknown: true })) as GetPosStockAvailabilityInput

    await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')
    if (!(await findActiveStoreBranchData(prisma, data.branchId, data.storeId))) {
      throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    }

    const availability = await getStockAvailabilityBatchData(data.variantIds, data.branchId)
    return formatSuccess('success.order.fetched', availability)
  })
}
