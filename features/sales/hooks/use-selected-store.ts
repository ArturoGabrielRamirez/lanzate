'use client'

import { useContext } from 'react'

import { SelectedStoreContext } from '@/features/sales/context/selected-store-context'
import type { SelectedStoreContextType } from '@/features/sales/types/pos.types'

export function useSelectedStore(): SelectedStoreContextType {
  const ctx = useContext(SelectedStoreContext)
  if (!ctx) {
    throw new Error('useSelectedStore must be used within SelectedStoreProvider')
  }
  return ctx
}
