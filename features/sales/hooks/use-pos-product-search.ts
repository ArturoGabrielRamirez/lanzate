'use client'

import { useEffect, useRef, useTransition } from 'react'
import { useState } from 'react'

import { getProductsAction } from '@/features/products/actions/get-products.action'
import type { ProductListItem } from '@/features/products/types/product.types'

export function usePosProductSearch(storeId: string | null, branchId: string | null) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductListItem[]>([])
  const [isPending, startTransition] = useTransition()
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!storeId || query.trim() === '') {
      setResults([])
      return
    }

    debounceRef.current = setTimeout(() => {
      startTransition(async () => {
        const result = await getProductsAction({
          storeId,
          branchId: branchId ?? undefined,
          search: query.trim(),
          status: 'ACTIVE',
          page: 1,
          pageSize: 20,
        })

        if (!result.hasError && result.payload) {
          setResults(result.payload.data)
        } else {
          setResults([])
        }
      })
    }, 300)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query, storeId, branchId])

  return { query, setQuery, results, isPending }
}
