'use client'

import { useCallback, useEffect, useState } from 'react'

import { getLastSaleNumberAction } from '@/features/sales/actions/get-last-sale-number.action'

export function usePosSaleNumber(storeId: string | undefined) {
  const [nextSaleNumber, setNextSaleNumber] = useState<number | null>(null)

  const refresh = useCallback(async () => {
    if (!storeId) return
    const result = await getLastSaleNumberAction(storeId)
    if (!result.hasError && result.payload != null) {
      setNextSaleNumber(result.payload)
    }
  }, [storeId])

  useEffect(() => { refresh() }, [refresh])

  return { nextSaleNumber, refresh }
}
