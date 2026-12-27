'use client'

import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'

/**
 * Use POS Sale Number
 *
 * The next sale number of the chosen store, read from the POS startup (never another store's).
 * `refresh` asks the server for it again (after a sale).
 */
export function usePosSaleNumber(storeId: string | undefined) {
  const { storeData, refreshSaleNumber } = usePosStartup()
  const nextSaleNumber = storeId && storeData?.storeId === storeId ? storeData.nextSaleNumber : null

  return { nextSaleNumber, refresh: refreshSaleNumber }
}
