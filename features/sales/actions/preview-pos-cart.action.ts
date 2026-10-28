'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { previewPosCartSchema } from '@/features/sales/schemas/pos-cart-preview.schema'
import { previewPosCartService } from '@/features/sales/services/preview-pos-cart.service'
import type { PosCartPreview, PreviewPosCartInput } from '@/features/sales/types/pos-cart-pricing.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Preview POS Cart Action
 *
 * Prices the POS cart with the same service the sale transaction uses, without
 * writing anything. Requires a session with permission to sell in the store.
 */
export async function previewPosCartAction(
  input: PreviewPosCartInput,
): Promise<ServerResponse<PosCartPreview>> {
  return actionWrapper<PosCartPreview>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = (await previewPosCartSchema.validate(input, { abortEarly: false, stripUnknown: true })) as PreviewPosCartInput

    await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    const preview = await previewPosCartService(data)
    return formatSuccess('success.order.fetched', preview)
  })
}
