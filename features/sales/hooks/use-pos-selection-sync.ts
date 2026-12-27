'use client'

import { useEffect, useRef } from 'react'

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift'
import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import { pickPosBranch, readRememberedPosBranchId } from '@/features/sales/utils/pos-branch-memory'

/**
 * Use POS Selection Sync
 *
 * Which branch the POS sells from (cash registers spec §6.1, R-12), decided once for the screen
 * (it used to live in the branch selector, which remounts):
 * - when the chosen store's branches arrive, `pickPosBranch` picks (shift's branch, the one
 *   already selected, the remembered one, the main one); no branches or a failed store: none;
 * - when the shift arrives or changes, its branch wins (the server rejects a sale from another
 *   branch, `CASH_SHIFT_OTHER_BRANCH`).
 * The two are independent of the order in which branches and shift arrive.
 *
 * Mount it once, inside `PosCashShiftProvider`.
 */
export function usePosSelectionSync(): void {
  const { selectedStore } = useSelectedStore()
  const { selectedBranch, setSelectedBranch, setIsLoadingBranch } = useSelectedBranch()
  const { shift } = usePosCashShift()
  const { storeData, ownerId } = usePosStartup()
  const storeId = selectedStore?.id
  const shiftBranchId = shift?.branch.id ?? null

  const dataOfStore = storeData && storeData.storeId === storeId ? storeData : null
  const branches = dataOfStore?.branches
  const dataStatus = dataOfStore?.status ?? 'loading'
  const branchesStatus = dataOfStore?.branchesStatus ?? 'loading'

  // Read when the branches arrive: they must be the latest values, not a trigger
  const shiftBranchIdRef = useRef(shiftBranchId)
  const selectedBranchIdRef = useRef(selectedBranch?.id ?? null)
  useEffect(() => {
    shiftBranchIdRef.current = shiftBranchId
    selectedBranchIdRef.current = selectedBranch?.id ?? null
  }, [shiftBranchId, selectedBranch?.id])

  useEffect(() => {
    if (!storeId) {
      setSelectedBranch(null)
      setIsLoadingBranch(false)
      return
    }
    // The branches of this store are still on their way
    if (dataStatus === 'loading' || (branchesStatus === 'loading' && !branches?.length)) {
      setIsLoadingBranch(true)
      return
    }
    // The whole store failed (no access, no connection), or its branches did and there is no list: nothing to sell from
    if (dataStatus === 'error' || (branchesStatus === 'error' && !branches?.length)) {
      setSelectedBranch(null)
      setIsLoadingBranch(false)
      return
    }
    // A reload in progress, or a failed one that kept the list: the choice stands
    if (branchesStatus !== 'ready') {
      setIsLoadingBranch(false)
      return
    }
    const preferred = pickPosBranch({
      branches: branches ?? [],
      shiftBranchId: shiftBranchIdRef.current,
      currentBranchId: selectedBranchIdRef.current,
      rememberedBranchId: readRememberedPosBranchId(ownerId, storeId),
    })
    setSelectedBranch(preferred)
    setIsLoadingBranch(false)
  }, [storeId, dataStatus, branchesStatus, branches, ownerId, setSelectedBranch, setIsLoadingBranch])

  // The shift arrived (or changed) after the branches: pin its branch
  useEffect(() => {
    if (!shiftBranchId) return
    const shiftBranch = branches?.find((b) => b.id === shiftBranchId)
    if (shiftBranch && shiftBranch.id !== selectedBranch?.id) setSelectedBranch(shiftBranch)
  }, [shiftBranchId, branches, selectedBranch?.id, setSelectedBranch])
}
