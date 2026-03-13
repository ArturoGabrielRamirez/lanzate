'use client'

import { useEffect, useOptimistic, useState, useTransition } from 'react'

import { getLastSaleNumberAction } from '@/features/sales/actions'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/**
 * PosSaleNumber
 *
 * Self-contained sale number display for the POS header.
 * Subscribes to the selected store via context and fetches
 * the next sale number from the DB independently.
 *
 * Re-fetches whenever the user switches stores.
 *
 * - useState: persists the confirmed sale number
 * - useTransition: drives the async fetch per store change
 * - useOptimistic(saleNumber): shows null (skeleton) optimistically
 *   while fetching; reverts to saleNumber once transition commits
 */
export function PosSaleNumber() {
  const { selectedStore } = useSelectedStore()
  const [saleNumber, setSaleNumber] = useState<number | null>(null)
  const [, startTransition] = useTransition()

  const [optimisticNumber, setOptimisticNumber] = useOptimistic<number | null>(saleNumber)

  useEffect(() => {
    if (!selectedStore?.id) return

    startTransition(async () => {
      setOptimisticNumber(null)
      const result = await getLastSaleNumberAction(selectedStore.id)

      if (!result.hasError && result.payload != null) {
        setSaleNumber(result.payload)
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStore?.id])

  if (optimisticNumber === null) {
    return (
      <Skeleton className="hidden sm:block h-3 w-12 rounded bg-zinc-800" />
    )
  }

  return (
    <span className="hidden sm:block text-xs font-mono text-zinc-600 tabular-nums">
      #{String(optimisticNumber).padStart(4, '0')}
    </span>
  )
}
