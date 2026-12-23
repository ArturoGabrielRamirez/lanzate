'use client'

import { useOptimistic } from 'react'

import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosStore } from '@/features/sales/types'
import type { PosStoreChoice } from '@/features/sales/types/pos.types'

/**
 * The store part of the POS context selector. A view of the POS startup: the stores come from
 * `PosStartupProvider` (one request for the whole screen), so it asks for nothing and remounting
 * the selector costs no request. Choosing a store only asks the screen to change it
 * (`pos:requestStoreChange`); the screen applies it (with the cart confirmation) and the provider
 * remembers it.
 *
 * - `loading`: the startup has not answered and there is no list yet;
 * - `empty`: nothing saved on the device and no connection (the screen says so; "create a store"
 *   would be wrong);
 * - `none`: the person has no store yet;
 * - `ready`: the list and the store being sold from.
 */
export function usePosStoreChoice(): PosStoreChoice {
  const { selectedStore } = useSelectedStore()
  const { stores, startup } = usePosStartup()
  // Instant feedback while the screen applies the change
  const [optimisticSelected] = useOptimistic<PosStore | null>(selectedStore)
  const isPending = startup === 'loading'

  const choose = (store: PosStore) => {
    document.dispatchEvent(new CustomEvent('pos:requestStoreChange', { detail: store }))
  }

  if (isPending && stores.length === 0) return { status: 'loading', stores, current: null, choose }
  if (startup === 'empty') return { status: 'empty', stores, current: null, choose }
  if (stores.length === 0) return { status: 'none', stores, current: null, choose }
  return { status: 'ready', stores, current: optimisticSelected ?? selectedStore, choose }
}
