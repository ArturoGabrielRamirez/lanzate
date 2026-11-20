'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import { getPosLastOrdersForDrawerAction } from '@/features/sales/actions/get-last-orders-for-drawer.action'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'

/**
 * The POS's "Últimas ventas" drawer (cash registers §6.1, R-11). Loads while
 * open: on opening, when the store or the POS's shift changes (`cashShiftId`,
 * only a reload key: the server decides the scope on its own) and after
 * every sale (`POS_SALE_COMPLETED_EVENT`). Closed, it waits for the next
 * opening. An answer that arrives after a newer request is dropped; a failed
 * one (no network, server error) keeps the rows shown.
 */
export function usePosLastOrdersDrawer(storeId: string | null, open: boolean, cashShiftId: string | null = null) {
  const [orders, setOrders] = useState<PosLastOrderDrawerRow[]>([])
  const [isPending, startTransition] = useTransition()
  const requestRef = useRef(0)

  const fetch = useCallback(() => {
    if (!storeId) return
    const requestId = ++requestRef.current
    startTransition(async () => {
      // No network (or a server error): keep the rows already shown. A
      // rejection inside a transition would reach the error boundary
      const result = await getPosLastOrdersForDrawerAction(storeId).catch(() => null)
      if (requestId !== requestRef.current) return
      if (result && !result.hasError && result.payload) setOrders(result.payload)
    })
  }, [storeId])

  useEffect(() => {
    if (!open || !storeId) return
    fetch()
  }, [storeId, open, fetch, cashShiftId])

  useEffect(() => {
    if (!open) return
    window.addEventListener(POS_SALE_COMPLETED_EVENT, fetch)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, fetch)
  }, [open, fetch])

  return { orders, isPending, refresh: fetch }
}
