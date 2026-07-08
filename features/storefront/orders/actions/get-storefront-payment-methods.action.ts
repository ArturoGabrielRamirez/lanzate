'use server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getStorefrontPaymentMethodsData } from '@/features/storefront/orders/data/get-storefront-payment-methods.data'
import { getStorefrontPaymentMethodsSchema } from '@/features/storefront/orders/schemas/get-storefront-payment-methods.schema'
import type { StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'

export async function getStorefrontPaymentMethodsAction(input: {
  branchId: string
}): Promise<ServerResponse<StorefrontPaymentMethod[]>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontPaymentMethodsSchema.validate(input, { abortEarly: false })
    const result = await getStorefrontPaymentMethodsData(validated.branchId)
    return formatSuccess('success.paymentMethods.fetched', result)
  })
}
