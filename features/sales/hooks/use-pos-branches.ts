'use client'

import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import type { PosBranch, PosBranchesStatus, UsePosBranchesStateResult } from '@/features/sales/types/pos.types'

/**
 * Use POS Branches State
 *
 * Active branches of the store, plus whether the load finished (`ready`) or
 * failed (`error`) and a way to retry. `idle` without a store. They come from the POS startup
 * (`PosStartupProvider`), so this hook asks for nothing; `reload` asks the server for the
 * branches part only. Another store's list is never shown, and a failed retry keeps the list.
 */
export function usePosBranchesState(storeId: string | undefined): UsePosBranchesStateResult {
  const { storeData, reloadBranches } = usePosStartup()

  if (!storeId) return { branches: [], status: 'idle', reload: reloadBranches }
  // The data of another store (one render, before the provider switches) is never shown
  if (!storeData || storeData.storeId !== storeId) return { branches: [], status: 'loading', reload: reloadBranches }

  const status: PosBranchesStatus =
    storeData.status === 'loading' ? 'loading' : storeData.status === 'error' ? 'error' : storeData.branchesStatus
  return { branches: storeData.branches, status, reload: reloadBranches }
}

/**
 * Use POS Branches
 *
 * Active branches of the store for the POS checkout: the pickup-branch
 * selector and the pickup-branch name on the warnings and the confirmation (M3).
 */
export function usePosBranches(storeId: string | undefined): PosBranch[] {
  return usePosBranchesState(storeId).branches
}
