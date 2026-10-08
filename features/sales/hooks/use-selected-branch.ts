'use client'

import { useContext } from 'react'

import { SelectedBranchContext } from '@/features/sales/context/selected-branch-context'
import type { SelectedBranchContextType } from '@/features/sales/types/pos.types'

export function useSelectedBranch(): SelectedBranchContextType {
  const ctx = useContext(SelectedBranchContext)
  if (!ctx) {
    throw new Error('useSelectedBranch must be used within SelectedBranchProvider')
  }
  return ctx
}

