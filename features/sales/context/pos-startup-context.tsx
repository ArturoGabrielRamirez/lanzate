'use client'

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readLocalShift } from '@/features/cash-registers/hooks/use-my-cash-shift'
import type { ServerResponse } from '@/features/global/types'
import { getPosStartupAction } from '@/features/sales/actions/get-pos-startup.action'
import { getPosStoreDataAction } from '@/features/sales/actions/get-pos-store-data.action'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type {
  PosStartup,
  PosStartupContextValue,
  PosStartupStatus,
  PosStoreData,
  PosStoreDataState,
  PosStoreSectionKey,
  RefreshCheckoutDataInput,
} from '@/features/sales/types/pos-startup.types'
import type { PosStore } from '@/features/sales/types/pos.types'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { readRememberedPosStoreId, rememberPosStoreId } from '@/features/sales/utils/pos-store-memory'
import { toPosMethodsOutcome } from '@/features/sales/utils/to-pos-methods-outcome'

export const PosStartupContext = createContext<PosStartupContextValue | null>(null)

/** The state of a store whose data has not arrived (`loading`) or failed (`error`). */
function emptyStoreData(storeId: string, status: 'loading' | 'error'): PosStoreDataState {
  return {
    storeId,
    status,
    branches: [],
    branchesStatus: status === 'loading' ? 'loading' : 'error',
    checkoutSettings: null,
    nextSaleNumber: null,
    shiftSeed: { result: null, askedReference: null },
  }
}

/** Turns the server's parts into the provider's state: a failed part never takes down the others. */
function toStoreDataState(storeId: string, data: PosStoreData): PosStoreDataState {
  const { branches, cashShift, checkoutSettings, nextSaleNumber } = data
  return {
    storeId,
    status: 'ready',
    branches: branches?.ok ? branches.value : [],
    branchesStatus: branches?.ok ? 'ready' : 'error',
    checkoutSettings: checkoutSettings?.ok ? checkoutSettings.value : null,
    nextSaleNumber: nextSaleNumber?.ok ? nextSaleNumber.value : null,
    shiftSeed: cashShift?.ok
      ? { result: cashShift.value, askedReference: cashShift.askedReference }
      : { result: null, askedReference: null },
  }
}

/**
 * POS Startup Provider
 *
 * Asks once, when the POS opens, for everything it needs to sell (`getPosStartupAction`: stores
 * and, for the chosen store, branches, cash shift, checkout settings and next sale number) and
 * hands it to the whole screen. It lives above everything that remounts (the selectors move
 * between the blueprint bar and `PosHeader`), so remounting asks for nothing.
 *
 * A store change asks only for that store's parts (`getPosStoreDataAction`); the list of stores
 * is not asked again. Fast-load spec 6.1.
 */
export function PosStartupProvider({ children }: { children: React.ReactNode }) {
  const { selectedStore, setSelectedStore, setIsLoadingStore } = useSelectedStore()
  const [startup, setStartup] = useState<PosStartupStatus>('loading')
  const [stores, setStores] = useState<PosStore[]>([])
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [storeData, setStoreData] = useState<PosStoreDataState | null>(null)

  // A response that arrives after a newer request (or another store change) is dropped
  const requestRef = useRef(0)
  // The latest value of what the callbacks read after an await
  const ownerIdRef = useRef<string | null>(null)
  const storeDataRef = useRef<PosStoreDataState | null>(null)
  // Per part, so two reloads of the same part keep only the last (and a store change drops them all)
  const sectionSeqRef = useRef<Partial<Record<PosStoreSectionKey, number>>>({})
  // The last store this provider knows the screen is on. The startup sets it; a different
  // `selectedStore` afterwards is a choice by the person, and only that is remembered
  const knownStoreIdRef = useRef<string | null>(null)

  const commitStoreData = useCallback((next: PosStoreDataState | null) => {
    storeDataRef.current = next
    setStoreData(next)
  }, [])

  // Startup: one request for the stores and the chosen store's data
  useEffect(() => {
    const requestId = ++requestRef.current
    void (async () => {
      const userId = await getQueueOwnerId()
      const rememberedStoreId = readRememberedPosStoreId(userId)
      const localShiftReference = rememberedStoreId
        ? (readLocalShift(userId, rememberedStoreId)?.clientReferenceId ?? null)
        : null

      let answer: PosStartup | null = null
      try {
        const result = await getPosStartupAction({ rememberedStoreId, localShiftReference })
        if (!result.hasError && result.payload) answer = result.payload
      } catch {
        // No connection or a server failure: the startup failed as a whole
      }
      if (requestId !== requestRef.current) return

      ownerIdRef.current = userId
      if (!answer) {
        // As when the list of stores failed before: no store chosen, "Crear tienda"; the shift gets no seed
        setOwnerId(userId)
        setStartup('error')
        commitStoreData(null)
        setIsLoadingStore(false)
        return
      }

      const chosen = answer.storeId ? (answer.stores.find((s) => s.id === answer.storeId) ?? null) : null
      knownStoreIdRef.current = chosen?.id ?? null
      // One batch: the chosen store and its data arrive in the same render, so the shift hook
      // finds its seed and never asks on its own
      setOwnerId(userId)
      setStores(answer.stores)
      setStartup('ready')
      if (chosen) {
        commitStoreData(
          answer.data && !answer.dataError ? toStoreDataState(chosen.id, answer.data) : emptyStoreData(chosen.id, 'error'),
        )
        setSelectedStore(chosen)
      } else {
        commitStoreData(null)
      }
      setIsLoadingStore(false)
    })()
    // Runs once on mount (twice in StrictMode: the second request wins)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectedStoreId = selectedStore?.id

  // Store change: only that store's parts. A store whose data has not arrived is "loading",
  // never the previous store's data
  useEffect(() => {
    if (!selectedStoreId || startup !== 'ready') return
    if (storeDataRef.current?.storeId === selectedStoreId) return

    const requestId = ++requestRef.current
    commitStoreData(emptyStoreData(selectedStoreId, 'loading'))
    void (async () => {
      const userId = ownerIdRef.current
      const localShiftReference = readLocalShift(userId, selectedStoreId)?.clientReferenceId ?? null
      let data: PosStoreData | null = null
      try {
        const result = await getPosStoreDataAction({ storeId: selectedStoreId, localShiftReference })
        if (!result.hasError && result.payload) data = result.payload
      } catch {
        // Offline or no access: the store stays in `error`, the list of stores is kept
      }
      if (requestId !== requestRef.current) return
      commitStoreData(data ? toStoreDataState(selectedStoreId, data) : emptyStoreData(selectedStoreId, 'error'))
    })()
  }, [selectedStoreId, startup, commitStoreData])

  // Remember only what the person chooses (the confirmed change from the selector or from
  // `pos:requestStoreChange`), not what the startup assigned: if the server skipped a disabled
  // store, the remembered one must not be overwritten
  useEffect(() => {
    if (!selectedStoreId || selectedStoreId === knownStoreIdRef.current) return
    knownStoreIdRef.current = selectedStoreId
    rememberPosStoreId(ownerIdRef.current, selectedStoreId)
  }, [selectedStoreId])

  // Asks again for some parts of the chosen store, keeping the rest of its state. Returns what the
  // action came back with (or the rejection) so a caller that asked for a part that is not state
  // (the payment methods) can use it; the guards below only decide whether `apply` runs.
  // `branchId` is sent only when defined (the server requires it with `paymentMethods`)
  const reloadSections = useCallback(
    async (
      sections: PosStoreSectionKey[],
      apply: (prev: PosStoreDataState, data: PosStoreData | null) => PosStoreDataState,
      branchId?: string,
    ): Promise<PromiseSettledResult<ServerResponse<PosStoreData>> | null> => {
      const current = storeDataRef.current
      if (!current) return null
      const targetStoreId = current.storeId
      const requestAtStart = requestRef.current
      const seqs = sectionSeqRef.current
      // `paymentMethods` is not part of the state: it is not stamped, so a methods-only request
      // never makes a fuller one drop its settings and number
      const stamps = sections
        .filter((key) => key !== 'paymentMethods')
        .map((key) => ({ key, seq: (seqs[key] = (seqs[key] ?? 0) + 1) }))

      let settled: PromiseSettledResult<ServerResponse<PosStoreData>>
      try {
        settled = {
          status: 'fulfilled',
          value: await getPosStoreDataAction({ storeId: targetStoreId, sections, ...(branchId ? { branchId } : {}) }),
        }
      } catch (reason) {
        // Offline: the part keeps what it had
        settled = { status: 'rejected', reason }
      }
      const data = settled.status === 'fulfilled' && !settled.value.hasError ? (settled.value.payload ?? null) : null
      const latest = storeDataRef.current
      if (!latest || latest.storeId !== targetStoreId || requestRef.current !== requestAtStart) return settled
      if (stamps.some(({ key, seq }) => sectionSeqRef.current[key] !== seq)) return settled
      const next = apply(latest, data)
      if (next !== latest) commitStoreData(next)
      return settled
    },
    [commitStoreData],
  )

  const reloadBranches = useCallback(() => {
    const current = storeDataRef.current
    if (!current) return
    // Keeps the list of this store while it loads (a failed retry keeps it too)
    commitStoreData({ ...current, branchesStatus: 'loading' })
    void reloadSections(['branches'], (prev, data) => {
      const part = data?.branches
      return part?.ok
        ? { ...prev, branches: part.value, branchesStatus: 'ready' }
        : { ...prev, branchesStatus: 'error' }
    })
  }, [commitStoreData, reloadSections])

  const refreshSaleNumber = useCallback(async () => {
    await reloadSections(['nextSaleNumber'], (prev, data) => {
      const part = data?.nextSaleNumber
      return part?.ok ? { ...prev, nextSaleNumber: part.value } : prev
    })
  }, [reloadSections])

  // One request for the checkout: the methods of the till's branch (returned) and, on a refresh,
  // the settings and the sale number (applied to the state; a part that fails keeps what it had).
  // It never touches the branches or the shift seed, and a reply the guards drop is still returned
  const refreshCheckoutData = useCallback(
    async ({ storeId, branchId, withCheckoutData }: RefreshCheckoutDataInput) => {
      // The store changed under us: nothing to ask
      if (storeDataRef.current?.storeId !== storeId) return null
      const sections: PosStoreSectionKey[] = withCheckoutData
        ? ['paymentMethods', 'checkoutSettings', 'nextSaleNumber']
        : ['paymentMethods']
      const settled = await reloadSections(
        sections,
        (prev, data) => {
          if (!withCheckoutData) return prev
          const settings = data?.checkoutSettings
          const number = data?.nextSaleNumber
          if (!settings?.ok && !number?.ok) return prev
          return {
            ...prev,
            checkoutSettings: settings?.ok ? settings.value : prev.checkoutSettings,
            nextSaleNumber: number?.ok ? number.value : prev.nextSaleNumber,
          }
        },
        branchId,
      )
      return settled && toPosMethodsOutcome(settled)
    },
    [reloadSections],
  )

  const value = useMemo<PosStartupContextValue>(
    () => ({ startup, stores, ownerId, storeData, reloadBranches, refreshSaleNumber, refreshCheckoutData }),
    [startup, stores, ownerId, storeData, reloadBranches, refreshSaleNumber, refreshCheckoutData],
  )

  return <PosStartupContext.Provider value={value}>{children}</PosStartupContext.Provider>
}
