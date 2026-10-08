'use client'

import { createContext, useState } from 'react'

import type { PosStore, SelectedStoreContextType } from '@/features/sales/types/pos.types'

export const SelectedStoreContext = createContext<SelectedStoreContextType | null>(null)

export function SelectedStoreProvider({ children }: { children: React.ReactNode }) {
  const [selectedStore, setSelectedStore] = useState<PosStore | null>(null)
  const [isLoadingStore, setIsLoadingStore] = useState(true)

  return (
    <SelectedStoreContext.Provider
      value={{ selectedStore, setSelectedStore, isLoadingStore, setIsLoadingStore }}
    >
      {children}
    </SelectedStoreContext.Provider>
  )
}
