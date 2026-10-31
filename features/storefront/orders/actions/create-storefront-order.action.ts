'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { createStorefrontOrderSchema } from '@/features/storefront/orders/schemas/create-storefront-order.schema'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import type {
  CreateStorefrontOrderInput,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'
import { getClientIpHash } from '@/features/storefront/orders/utils/client-ip-hash'

export async function createStorefrontOrderAction(
  input: CreateStorefrontOrderInput
): Promise<ServerResponse<CreateStorefrontOrderResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)
    // Only the validated value reaches the service — unknown fields are stripped
    const data = (await createStorefrontOrderSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    })) as CreateStorefrontOrderInput

    let result: CreateStorefrontOrderResult
    try {
      result = await createStorefrontOrderService(dbUser.id, data, { clientIpHash: await getClientIpHash() })
    } catch (error) {
      // Price changed / below minimum — return the message with its values
      if (error instanceof PosOrderError) return formatError(error.message, error.messageValues)
      throw error
    }

    // A retry with the same clientReferenceId got the existing order back: the
    // store already heard about it (M30)
    if (!result.replayed) {
      fireNotification({
        storeId: data.storeId,
        type: 'ORDER_RECEIVED',
        payload: {
          orderId: result.orderId,
          orderNumber: String(result.saleNumber),
          channel: 'STOREFRONT',
          total: result.total,
        },
        permission: 'can_update_orders',
        excludeUserId: dbUser.id,
      })
    }

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, result)
  })
}

