'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { createStorefrontOrderSchema } from '@/features/storefront/orders/schemas/create-storefront-order.schema'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import type {
  CreateStorefrontOrderInput,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'

export async function createStorefrontOrderAction(
  input: CreateStorefrontOrderInput
): Promise<ServerResponse<CreateStorefrontOrderResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)
    await createStorefrontOrderSchema.validate(input, { abortEarly: false })

    const result = await createStorefrontOrderService(dbUser.id, input)
    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, result)
  })
}

