'use client'

import { useEffect, useState } from 'react'

import type { PosBranch } from '@/features/sales/types/pos.types'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'

/**
 * Use POS Branches
 *
 * Active branches of the store for the POS checkout: the pickup-branch
 * selector and the pickup-branch name on the warnings and the confirmation (M3).
 */
export function usePosBranches(storeId: string | undefined): PosBranch[] {
  const [branches, setBranches] = useState<PosBranch[]>([])

  useEffect(() => {
    if (!storeId) return
    let cancelled = false
    getStoreBranchesAction(storeId).then((result) => {
      if (cancelled || result.hasError || !result.payload) return
      setBranches(
        result.payload.map((b) => ({
          id: b.id,
          name: b.name,
          isMain: b.isMain,
          supportsDelivery: b.supportsDelivery,
          supportsPickup: b.supportsPickup,
        }))
      )
    })
    return () => { cancelled = true }
  }, [storeId])

  return branches
}
