'use server'

/**
 * Get Storefront Availability Action
 *
 * Public server action (no auth required): the live online availability of
 * some variants of a store (M25) — the grid's "Sin stock" badge, the product
 * page's stock line and the "Add to cart" cap read it from the browser so they
 * don't depend on the page's cache. The store comes from the subdomain and
 * never from a branch id, so it can't be used to read another store's stock.
 */

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { getStorefrontAvailabilityData } from '@/features/storefront/orders/data/get-storefront-availability.data'
import { getStorefrontAvailabilitySchema } from '@/features/storefront/orders/schemas/get-storefront-availability.schema'
import type { StorefrontAvailabilityMap } from '@/features/storefront/types/storefront-availability.types'
import { findStoreBySubdomainData } from '@/features/stores/data/find-store-by-subdomain.data'

export async function getStorefrontAvailabilityAction(input: {
  subdomain: string
  variantIds: string[]
}): Promise<ServerResponse<StorefrontAvailabilityMap>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontAvailabilitySchema.validate(input, { abortEarly: false })

    const store = await findStoreBySubdomainData(validated.subdomain)
    if (!store) return formatError('Store not found')

    const availability = await getStorefrontAvailabilityData(validated.variantIds, store.id)
    return formatSuccess('success.variantAvailability.fetched', availability)
  })
}
