'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { getOfflineCatalog } from '@/features/offline/data/catalog-memory'
import { searchOfflineCatalog } from '@/features/offline/utils/search-offline-catalog'
import { searchPosProductsAction } from '@/features/sales/actions/search-pos-products.action'
import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'
import type { PosVariantResult } from '@/features/sales/types/pos.types'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { mapPosSearchResults } from '@/features/sales/utils/map-pos-search-results'

const DEBOUNCE_MS = 300

/** The search over the catalog saved on the device (empty when there is none or it cannot be read). */
async function searchSavedCatalog(storeId: string, branchId: string | null, query: string): Promise<PosSearchProduct[]> {
  try {
    const ownerId = await getQueueOwnerId()
    if (!ownerId) return []
    const catalog = await getOfflineCatalog(storeId, ownerId)
    return catalog ? searchOfflineCatalog(catalog, { query, branchId }) : []
  } catch {
    return []
  }
}

export function usePosProductSearch(storeId: string | null, branchId: string | null) {
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<PosSearchProduct[]>([])
  const [isPending, setIsPending] = useState(false)
  // Request number: an answer that is not for the latest request is dropped
  const requestRef = useRef(0)

  useEffect(() => {
    const requestId = ++requestRef.current

    if (!storeId || query.trim() === '') {
      setProducts([])
      setIsPending(false)
      return
    }

    const timer = setTimeout(async () => {
      setIsPending(true)
      try {
        const result = await searchPosProductsAction({ storeId, branchId, query: query.trim() })
        if (requestId !== requestRef.current) return
        setProducts(!result.hasError && result.payload ? result.payload : [])
      } catch {
        // No response (no network, or a server failure outside the wrapper): search the catalog saved on the
        // device; with none saved, an empty list, no crash. An answer with an error never gets here
        const saved = await searchSavedCatalog(storeId, branchId, query.trim())
        if (requestId !== requestRef.current) return
        setProducts(saved)
      } finally {
        if (requestId === requestRef.current) setIsPending(false)
      }
    }, DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [query, storeId, branchId])

  const results: PosVariantResult[] = useMemo(() => mapPosSearchResults(products), [products])

  return { query, setQuery, results, isPending }
}
