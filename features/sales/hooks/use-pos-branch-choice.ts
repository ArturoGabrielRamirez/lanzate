'use client'

import { useOptimistic, useTransition } from 'react'

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift'
import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosBranch, PosBranchChoice } from '@/features/sales/types/pos.types'
import { rememberPosBranchId } from '@/features/sales/utils/pos-branch-memory'

/**
 * The branch part of the POS context selector: which branch the POS sells from (cash registers
 * spec §6.1, R-12):
 * - with an open shift, its branch, and the choice is fixed (`lockedBy` names the register and the branch; the
 *   server rejects a sale from another branch, `CASH_SHIFT_OTHER_BRANCH`);
 * - without one, the branch this person last picked at this store (localStorage, works offline),
 *   else the main one. This part does not depend on the cash registers flag.
 *
 * A view of the POS startup: the branches come from `PosStartupProvider` and the choice (shift's
 * branch, remembered, main) is made once by `usePosSelectionSync`, so remounting the selector asks
 * for nothing and keeps the branch already selected. It only records what the person picks.
 */
export function usePosBranchChoice(): PosBranchChoice {
  const { selectedStore } = useSelectedStore()
  const { selectedBranch, setSelectedBranch } = useSelectedBranch()
  const { shift } = usePosCashShift()
  const { storeData, ownerId } = usePosStartup()
  const [, startTransition] = useTransition()
  const [optimisticSelected, setOptimisticSelected] = useOptimistic<PosBranch | null>(selectedBranch)
  const storeId = selectedStore?.id

  // The list of another store (one render, before the provider switches) is never shown
  const dataOfStore = storeData && storeData.storeId === storeId ? storeData : null
  const branches = dataOfStore?.branches ?? []
  const isLoading = !dataOfStore || dataOfStore.status === 'loading'
  const shiftBranchId = shift?.branch.id ?? null
  const lockedBy = shift && branches.some((b) => b.id === shiftBranchId)
    ? { register: shift.register.name, branchName: shift.branch.name }
    : null

  const choose = (branch: PosBranch) => {
    startTransition(() => {
      setOptimisticSelected(branch)
      setSelectedBranch(branch)
    })
    if (storeId) rememberPosBranchId(ownerId, storeId, branch.id)
  }

  if (!storeId) return { status: 'hidden', branches: [], current: null, lockedBy: null, choose }
  if (isLoading && branches.length === 0) return { status: 'loading', branches, current: null, lockedBy: null, choose }
  return { status: 'ready', branches, current: optimisticSelected ?? selectedBranch, lockedBy, choose }
}
