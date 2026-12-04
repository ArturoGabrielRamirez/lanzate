'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { searchPosProductsAction } from '@/features/sales/actions/search-pos-products.action'
import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'
import type { PosVariantResult } from '@/features/sales/types/pos.types'
import { mapPosSearchResults } from '@/features/sales/utils/map-pos-search-results'

const DEBOUNCE_MS = 300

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
        // No network (or a server failure outside the wrapper): empty list, no crash
        if (requestId !== requestRef.current) return
        setProducts([])
      } finally {
        if (requestId === requestRef.current) setIsPending(false)
      }
    }, DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [query, storeId, branchId])

  const results: PosVariantResult[] = useMemo(() => mapPosSearchResults(products), [products])

  return { query, setQuery, results, isPending }
}
