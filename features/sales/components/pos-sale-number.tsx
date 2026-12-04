'use client'

import { usePosSaleNumber } from '@/features/sales/hooks/use-pos-sale-number'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/**
 * PosSaleNumber
 *
 * The next sale number for the POS header. It reads the number the POS startup loaded
 * (`PosStartupProvider`), so it asks for nothing on its own, remounting costs no request, and
 * it updates after a sale like the number on the cart card. While the chosen store's number has
 * not arrived (startup, store change) it shows a skeleton, never the previous store's number.
 */
export function PosSaleNumber() {
  const { selectedStore } = useSelectedStore()
  const { nextSaleNumber } = usePosSaleNumber(selectedStore?.id)

  if (nextSaleNumber === null) {
    return (
      <Skeleton className="hidden sm:block h-3 w-12 rounded bg-zinc-800" />
    )
  }

  return (
    <span className="block text-xs font-mono text-zinc-600 tabular-nums">
      #{String(nextSaleNumber).padStart(4, '0')}
    </span>
  )
}
