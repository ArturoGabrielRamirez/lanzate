'use client'

import { createContext, useState } from 'react'

import type {
  PosBranch,
  SelectedBranchContextType,
} from '@/features/sales/types/pos.types'

export const SelectedBranchContext =
  createContext<SelectedBranchContextType | null>(null)

export function SelectedBranchProvider({ children }: { children: React.ReactNode }) {
  const [selectedBranch, setSelectedBranch] = useState<PosBranch | null>(null)
  const [isLoadingBranch, setIsLoadingBranch] = useState(true)

  return (
    <SelectedBranchContext.Provider
      value={{
        selectedBranch,
        setSelectedBranch,
        isLoadingBranch,
        setIsLoadingBranch,
      }}
    >
      {children}
    </SelectedBranchContext.Provider>
  )
}

