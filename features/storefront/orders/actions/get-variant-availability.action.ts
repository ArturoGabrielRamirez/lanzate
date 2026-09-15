'use server'

/**
 * Get Variant Availability Action
 *
 * Public server action (no auth required) that returns the number of units
 * available for a specific variant at a specific branch.
 *
 * Called client-side on the product detail page when a variant is selected
 * to avoid stale ISR data for stock display.
 */

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import { getVariantAvailabilitySchema } from '@/features/storefront/orders/schemas/get-variant-availability.schema'

export async function getVariantAvailabilityAction(input: {
  variantId: string
  branchId: string
}): Promise<ServerResponse<{ available: number }>> {
  return actionWrapper(async () => {
    await getVariantAvailabilitySchema.validate(input, { abortEarly: false })

    const available = await getAvailableQuantityData(input.variantId, input.branchId)

    return formatSuccess('success.variantAvailability.fetched', { available })
  })
}
