'use client'

import { useCallback, useEffect, useState } from 'react'

import type { PosBranch, PosBranchesStatus, UsePosBranchesStateResult } from '@/features/sales/types/pos.types'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'

interface PosBranchesState {
  /** The store this state belongs to: another store's list is never shown. */
  storeId: string | null
  status: PosBranchesStatus
  branches: PosBranch[]
}

const IDLE: PosBranchesState = { storeId: null, status: 'idle', branches: [] }

/**
 * Use POS Branches State
 *
 * Active branches of the store, plus whether the load finished (`ready`) or
 * failed (`error`) and a way to retry. `idle` without a store.
 */
export function usePosBranchesState(storeId: string | undefined): UsePosBranchesStateResult {
  const [state, setState] = useState<PosBranchesState>(IDLE)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!storeId) {
      setState(IDLE)
      return
    }
    let cancelled = false
    setState((prev) => ({ storeId, status: 'loading', branches: prev.storeId === storeId ? prev.branches : [] }))
    getStoreBranchesAction(storeId)
      .then((result) => {
        if (cancelled) return
        if (result.hasError || !result.payload) {
          setState((prev) => ({ storeId, status: 'error', branches: prev.storeId === storeId ? prev.branches : [] }))
          return
        }
        setState({
          storeId,
          status: 'ready',
          branches: result.payload.map((b) => ({
            id: b.id,
            name: b.name,
            isMain: b.isMain,
            supportsDelivery: b.supportsDelivery,
            supportsPickup: b.supportsPickup,
          })),
        })
      })
      .catch(() => {
        if (!cancelled) setState((prev) => ({ storeId, status: 'error', branches: prev.storeId === storeId ? prev.branches : [] }))
      })
    return () => { cancelled = true }
  }, [storeId, reloadKey])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])

  // A state left from another store (one render, before the effect resets it) is never shown
  if (!storeId) return { branches: [], status: 'idle', reload }
  if (state.storeId !== storeId) return { branches: [], status: 'loading', reload }
  return { branches: state.branches, status: state.status, reload }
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
