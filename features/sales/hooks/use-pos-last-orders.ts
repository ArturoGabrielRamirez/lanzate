'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'

import { getLastOrdersAction } from '@/features/sales/actions/get-last-orders.action'
import type { PosLastOrder } from '@/features/sales/types/pos.types'

export function usePosLastOrders(storeId: string | null) {
  const [lastOrders, setLastOrders] = useState<PosLastOrder[]>([])
  const [isPending, startTransition] = useTransition()

  const fetch = useCallback(() => {
    if (!storeId) {
      setLastOrders([])
      return
    }
    startTransition(async () => {
      const result = await getLastOrdersAction(storeId)
      if (!result.hasError && result.payload) {
        setLastOrders(result.payload)
      } else {
        setLastOrders([])
      }
    })
  }, [storeId])

  useEffect(() => { fetch() }, [fetch])

  return { lastOrders, isPending, refresh: fetch }
}
