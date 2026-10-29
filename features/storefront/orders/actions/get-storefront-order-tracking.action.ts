'use server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess, formatError } from '@/features/global/utils/format-response'
import { getStorefrontOrderTrackingData } from '@/features/storefront/orders/data/get-storefront-order-tracking.data'
import { getStorefrontOrderTrackingSchema } from '@/features/storefront/orders/schemas/get-storefront-order-tracking.schema'
import type { OrderTrackingData } from '@/features/storefront/types/tracking.types'

/** Public on purpose (guest buyers have no session): the order link is the key, scoped to its store. */
export async function getStorefrontOrderTrackingAction(input: {
  orderId: string
  subdomain: string
}): Promise<ServerResponse<OrderTrackingData>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontOrderTrackingSchema.validate(input, { abortEarly: false })
    const data = await getStorefrontOrderTrackingData(validated.orderId, validated.subdomain)
    if (!data) return formatError('Order not found')
    return formatSuccess('success.orderTracking.fetched', data)
  })
}
