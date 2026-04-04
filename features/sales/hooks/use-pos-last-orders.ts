'use client'

import { useEffect, useState, useTransition } from 'react'

import { getLastOrdersAction } from '@/features/sales/actions/get-last-orders.action'
import type { PosLastOrder } from '@/features/sales/types/pos.types'

export function usePosLastOrders(storeId: string | null) {
  const [lastOrders, setLastOrders] = useState<PosLastOrder[]>([])
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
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

  return { lastOrders, isPending }
}
