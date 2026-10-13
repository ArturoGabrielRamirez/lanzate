'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'

import { getPosLastOrdersForDrawerAction } from '@/features/sales/actions/get-last-orders-for-drawer.action'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'

export function usePosLastOrdersDrawer(storeId: string | null, open: boolean) {
  const [orders, setOrders] = useState<PosLastOrderDrawerRow[]>([])
  const [isPending, startTransition] = useTransition()

  const fetch = useCallback(() => {
    if (!storeId) return
    startTransition(async () => {
      const result = await getPosLastOrdersForDrawerAction(storeId)
      if (!result.hasError && result.payload) {
        setOrders(result.payload)
      } else {
        setOrders([])
      }
    })
  }, [storeId])

  useEffect(() => {
    if (!open || !storeId) return
    fetch()
  }, [storeId, open, fetch])

  return { orders, isPending, refresh: fetch }
}
