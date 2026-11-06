'use client'

import { useEffect, useMemo, useState } from 'react'

import { getPosStockAvailabilityAction } from '@/features/sales/actions/get-pos-stock-availability.action'
import type { PickupBranchStock, PosStockAvailability, UsePickupBranchStockInput } from '@/features/sales/types/order-stock.types'

/**
 * Use Pickup Branch Stock
 *
 * When the POS sells for pickup at another branch (M3), the stock leaves from
 * that branch: this re-reads what each cart item can sell THERE, so the
 * checkout blocks, asks about expired lots and warns with the pickup branch's
 * numbers instead of the till's. Same branch → the cart as it is.
 *
 * If the pickup branch's stock can't be read (offline), items are left with
 * unknown availability — never the till's — and the server re-checks.
 */
export function usePickupBranchStock({ storeId, branchId, pickupBranchId, cartItems }: UsePickupBranchStockInput): PickupBranchStock {
  const pickupElsewhere = !!pickupBranchId && pickupBranchId !== branchId
  const variantKey = cartItems.map((i) => i.variantId).sort().join(',')
  const requestKey = pickupElsewhere && variantKey ? `${pickupBranchId}|${variantKey}` : null
  const [loaded, setLoaded] = useState<{ key: string; stock: Record<string, PosStockAvailability> } | null>(null)

  useEffect(() => {
    if (!requestKey || !storeId || !pickupBranchId) return
    let cancelled = false
    getPosStockAvailabilityAction({ storeId, branchId: pickupBranchId, variantIds: variantKey.split(',') })
      .then((result) => {
        if (!cancelled) setLoaded({ key: requestKey, stock: !result.hasError && result.payload ? result.payload : {} })
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: requestKey, stock: {} })
      })
    return () => { cancelled = true }
  }, [requestKey, storeId, pickupBranchId, variantKey])

  return useMemo(() => {
    if (!requestKey) return { items: cartItems, shortLines: [], isPending: false }
    if (loaded?.key !== requestKey) return { items: cartItems, shortLines: [], isPending: true }

    const stock = loaded.stock
    const items = cartItems.map((item) => {
      const entry = stock[item.variantId]
      if (!entry) return { ...item, availableStock: undefined, expiredStock: undefined, outOfStock: false }
      return {
        ...item,
        trackInventory: entry.tracked,
        availableStock: entry.available,
        expiredStock: entry.expired,
        outOfStock: entry.tracked && entry.available + entry.expired === 0,
      }
    })
    const shortLines = cartItems.flatMap((item) => {
      const entry = stock[item.variantId]
      if (!entry?.tracked || item.quantity <= entry.available + entry.expired) return []
      return [{ variantId: item.variantId, name: item.name, available: entry.available + entry.expired }]
    })
    return { items, shortLines, isPending: false }
  }, [requestKey, loaded, cartItems])
}
