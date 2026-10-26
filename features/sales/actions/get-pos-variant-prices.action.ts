'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getPosVariantPricesSchema } from '@/features/sales/schemas/pos-cart-preview.schema'
import type { GetPosVariantPricesInput, PosVariantPrice } from '@/features/sales/types/pos-cart-pricing.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Get POS Variant Prices Action
 *
 * Campaign-aware prices for the POS search results, in one batch with the single
 * price rule. Display only — what gets charged comes from the cart preview and
 * the sale transaction. Requires a session with permission to sell in the store.
 */
export async function getPosVariantPricesAction(
  input: GetPosVariantPricesInput,
): Promise<ServerResponse<Record<string, PosVariantPrice>>> {
  return actionWrapper<Record<string, PosVariantPrice>>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = (await getPosVariantPricesSchema.validate(input, { abortEarly: false, stripUnknown: true })) as GetPosVariantPricesInput

    await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    const resolved = await resolveEffectivePricesBatch(data.items, data.storeId)
    return formatSuccess('success.order.fetched', Object.fromEntries(resolved))
  })
}
