'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import { getLastOrdersAction } from '@/features/sales/actions/get-last-orders.action'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import type { PosLastOrder } from '@/features/sales/types/pos.types'

/**
 * The POS's "últimas órdenes" widget (cash registers §6.1, R-11). Reloads when
 * the store changes, when the POS's shift changes (`cashShiftId`, only a
 * reload key: the server decides the scope on its own) and after every sale
 * (`POS_SALE_COMPLETED_EVENT`). While `enabled` is false nothing is requested and the event is
 * not listened to (the POS turns it on once it is ready to sell; it then loads fresh). An answer that arrives after a newer request
 * is dropped; a failed one (no network, server error) keeps the rows shown.
 */
export function usePosLastOrders(storeId: string | null, cashShiftId: string | null = null, enabled = true) {
  const [lastOrders, setLastOrders] = useState<PosLastOrder[]>([])
  const [isPending, startTransition] = useTransition()
  const requestRef = useRef(0)

  const fetch = useCallback(() => {
    const requestId = ++requestRef.current
    if (!storeId) {
      setLastOrders([])
      return
    }
    startTransition(async () => {
      // No network (or a server error): keep the rows already shown. A
      // rejection inside a transition would reach the error boundary
      const result = await getLastOrdersAction(storeId).catch(() => null)
      if (requestId !== requestRef.current) return
      if (result && !result.hasError && result.payload) setLastOrders(result.payload)
    })
  }, [storeId])

  useEffect(() => {
    if (enabled) fetch()
  }, [fetch, cashShiftId, enabled])

  useEffect(() => {
    if (!enabled) return
    window.addEventListener(POS_SALE_COMPLETED_EVENT, fetch)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, fetch)
  }, [fetch, enabled])

  return { lastOrders, isPending, refresh: fetch }
}
