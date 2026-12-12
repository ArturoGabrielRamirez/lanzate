'use client'

import { useCallback, useContext, useEffect, useRef, useState, useTransition } from 'react'

import { readPosTopSnapshot } from '@/features/offline/services/read-pos-snapshots'
import { savePosTopSnapshot } from '@/features/offline/services/write-pos-snapshots'
import { captureOfflineEpoch } from '@/features/offline/utils/offline-lifecycle'
import { getTopProductsAction } from '@/features/sales/actions/get-top-products.action'
import { POS_SALE_COMPLETED_EVENT, POS_TOP_PRODUCTS_MIN_RELOAD_MS } from '@/features/sales/constants/pos'
import { PosStartupContext } from '@/features/sales/context/pos-startup-context'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

/** The top products saved on the device for this store, or null (none, another person's, unreadable). */
async function readSavedTop(ownerId: string | null, storeId: string): Promise<PosTopProduct[] | null> {
  try {
    return ownerId ? ((await readPosTopSnapshot(ownerId, storeId))?.products ?? null) : null
  } catch {
    return null
  }
}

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
  // The person of the POS session (the startup already resolved it): no `getSession` on every load. Null outside the POS
  const startupOwnerId = useContext(PosStartupContext)?.ownerId ?? null
  const ownerIdRef = useRef(startupOwnerId)
  useEffect(() => {
    ownerIdRef.current = startupOwnerId
  }, [startupOwnerId])
  const lastLoadRef = useRef<{ storeId: string; at: number } | null>(null)
  const shownStoreRef = useRef<string | null>(null)

  const load = useCallback((id: string) => {
    const requestId = ++requestRef.current
    lastLoadRef.current = { storeId: id, at: Date.now() }
    startTransition(async () => {
      // A rejection inside a transition would reach the error boundary
      // Taken before the call: an answer that comes back after a sign-out must not be saved (spec 4.5)
      const epoch = captureOfflineEpoch()
      const result = await getTopProductsAction(id).catch(() => null)
      if (requestId !== requestRef.current) return
      if (result && !result.hasError && result.payload) {
        shownStoreRef.current = id
        setTopProducts(result.payload)
        void savePosTopSnapshot({ ownerId: ownerIdRef.current, epoch }, id, result.payload)
      } else if (result) {
        shownStoreRef.current = null
        setTopProducts([])
      } else if (shownStoreRef.current !== id) {
        // No response: the rows already shown stay, but never another store's. With nothing shown, the ones saved
        // on the device (an answer with an error never uses them)
        const saved = await readSavedTop(ownerIdRef.current, id)
        if (requestId !== requestRef.current) return
        setTopProducts(saved ?? [])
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
