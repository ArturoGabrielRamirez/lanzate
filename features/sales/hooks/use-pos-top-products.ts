'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import { getTopProductsAction } from '@/features/sales/actions/get-top-products.action'
import { POS_SALE_COMPLETED_EVENT, POS_TOP_PRODUCTS_MIN_RELOAD_MS } from '@/features/sales/constants/pos'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

/**
 * The POS's "top productos" widget. Loads when the store changes (always, with no minimum) and,
 * once `enabled`, after a sale (`POS_SALE_COMPLETED_EVENT`) at most once every
 * `POS_TOP_PRODUCTS_MIN_RELOAD_MS`: the query groups every order line of the store. While
 * `enabled` is false nothing is requested. An answer that arrives after a newer request is
 * dropped; a rejection (no network) never reaches the error boundary and keeps the rows shown,
 * unless they belong to another store.
 */
export function usePosTopProducts(storeId: string | null, enabled = true) {
  const [topProducts, setTopProducts] = useState<PosTopProduct[]>([])
  const [isPending, startTransition] = useTransition()
  const requestRef = useRef(0)
  const lastLoadRef = useRef<{ storeId: string; at: number } | null>(null)
  const shownStoreRef = useRef<string | null>(null)

  const load = useCallback((id: string) => {
    const requestId = ++requestRef.current
    lastLoadRef.current = { storeId: id, at: Date.now() }
    startTransition(async () => {
      // A rejection inside a transition would reach the error boundary
      const result = await getTopProductsAction(id).catch(() => null)
      if (requestId !== requestRef.current) return
      if (result && !result.hasError && result.payload) {
        shownStoreRef.current = id
        setTopProducts(result.payload)
      } else if (result) {
        shownStoreRef.current = null
        setTopProducts([])
      } else if (shownStoreRef.current !== id) {
        // No network: the rows already shown stay, but never another store's
        setTopProducts([])
      }
    })
  }, [])

  const isRecentLoad = useCallback((id: string) => {
    const last = lastLoadRef.current
    return !!last && last.storeId === id && Date.now() - last.at < POS_TOP_PRODUCTS_MIN_RELOAD_MS
  }, [])

  useEffect(() => {
    if (!storeId) {
      requestRef.current++
      lastLoadRef.current = null
      shownStoreRef.current = null
      setTopProducts([])
      return
    }
    if (!enabled || isRecentLoad(storeId)) return
    load(storeId)
  }, [storeId, enabled, load, isRecentLoad])

  useEffect(() => {
    if (!storeId || !enabled) return
    const onSaleCompleted = () => {
      if (!isRecentLoad(storeId)) load(storeId)
    }
    window.addEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
  }, [storeId, enabled, load, isRecentLoad])

  return { topProducts, isPending }
}
