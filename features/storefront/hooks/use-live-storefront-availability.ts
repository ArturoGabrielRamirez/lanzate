'use client'

import { useEffect, useState } from 'react'

import { getStorefrontAvailabilityAction } from '@/features/storefront/orders/actions/get-storefront-availability.action'
import type { StorefrontAvailabilityMap } from '@/features/storefront/types/storefront-availability.types'

/**
 * Live online availability for the variants on screen (M25). The page is
 * cached for a while, so it renders with the server's numbers (`initial`) and
 * this replaces them with a fresh read once, on mount. If the read fails the
 * cached numbers stay — the checkout re-checks anyway. `isLoading` is true
 * until that read settles, either way.
 */
export function useLiveStorefrontAvailability(
  subdomain: string,
  variantIds: string[],
  initial: StorefrontAvailabilityMap,
): { availability: StorefrontAvailabilityMap; isLoading: boolean } {
  const [availability, setAvailability] = useState(initial)
  const idsKey = variantIds.join(',')
  const [settledKey, setSettledKey] = useState<string | null>(null)

  useEffect(() => {
    if (idsKey === '') return
    let cancelled = false

    getStorefrontAvailabilityAction({ subdomain, variantIds: idsKey.split(',') })
      .then((result) => {
        if (cancelled || result.hasError || !result.payload) return
        const fresh = result.payload
        setAvailability((current) => ({ ...current, ...fresh }))
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSettledKey(idsKey)
      })

    return () => {
      cancelled = true
    }
  }, [subdomain, idsKey])

  return { availability, isLoading: idsKey !== '' && settledKey !== idsKey }
}
