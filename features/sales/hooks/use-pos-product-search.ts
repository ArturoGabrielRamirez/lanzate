'use client'

import { useEffect, useRef, useTransition } from 'react'
import { useState } from 'react'

import { getProductsAction } from '@/features/products/actions/get-products.action'
import type { ProductListItem } from '@/features/products/types/product.types'
import { getPosVariantPricesAction } from '@/features/sales/actions/get-pos-variant-prices.action'
import type { PosVariantPrice } from '@/features/sales/types/pos-cart-pricing.types'

export function usePosProductSearch(storeId: string | null, branchId: string | null) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductListItem[]>([])
  // Campaign prices per variantId for the current results — display only
  const [prices, setPrices] = useState<Record<string, PosVariantPrice>>({})
  const [isPending, startTransition] = useTransition()
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!storeId || query.trim() === '') {
      setResults([])
      setPrices({})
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
          const products = result.payload.data
          setResults(products)

          // One batch with the single price rule; if it fails, list prices are shown
          const items = products.flatMap((p) => p.variants.map((v) => ({ variantId: v.id, productId: p.id })))
          const priceResult = items.length > 0
            ? await getPosVariantPricesAction({ storeId, items }).catch(() => null)
            : null
          setPrices(priceResult && !priceResult.hasError && priceResult.payload ? priceResult.payload : {})
        } else {
          setResults([])
          setPrices({})
        }
      })
    }, 300)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query, storeId, branchId])

  return { query, setQuery, results, prices, isPending }
}
