'use client'

import { useEffect, useTransition } from 'react'
import { useState } from 'react'

import { getTopProductsAction } from '@/features/sales/actions/get-top-products.action'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

export function usePosTopProducts(storeId: string | null) {
  const [topProducts, setTopProducts] = useState<PosTopProduct[]>([])
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!storeId) {
      setTopProducts([])
      return
    }

    startTransition(async () => {
      const result = await getTopProductsAction(storeId)
      if (!result.hasError && result.payload) {
        setTopProducts(result.payload)
      } else {
        setTopProducts([])
      }
    })
  }, [storeId])

  return { topProducts, isPending }
}
