'use client'

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readLocalShift } from '@/features/cash-registers/hooks/use-my-cash-shift'
import type { ServerResponse } from '@/features/global/types'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import { readPosMethodsSnapshot, readPosStartupSnapshot, readPosStoreDataSnapshot } from '@/features/offline/services/read-pos-snapshots'
import { savePosMethodsSnapshot, savePosStartupSnapshot, savePosStoreDataSnapshot } from '@/features/offline/services/write-pos-snapshots'
import { decidePosDataSource } from '@/features/offline/utils/decide-pos-data-source'
import type { PosServerAnswer } from '@/features/offline/utils/decide-pos-data-source'
import { captureOfflineEpoch } from '@/features/offline/utils/offline-lifecycle'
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
import type { PosMethodsLoadOutcome } from '@/features/sales/utils/resolve-pos-methods-load'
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
 * hands it to the whole screen. It lives above everything that remounts (the context bar moves
 * between the blueprint sheet and full screen), so remounting asks for nothing.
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
  // When the list of stores on screen was saved on the device (null: it came from the server)
  const [storesSavedAt, setStoresSavedAt] = useState<string | null>(null)
  // The payment methods on screen came from the device, for this store
  const [methodsSaved, setMethodsSaved] = useState<{ storeId: string; savedAt: string } | null>(null)
  // The payment methods provider says what it really published: the copy saved on the device, or the server's list
  const setMethodsSavedAt = useCallback((storeId: string, savedAtValue: string | null) => {
    setMethodsSaved((prev) => {
      if (savedAtValue === null) return prev?.storeId === storeId ? null : prev
      return prev?.storeId === storeId && prev.savedAt === savedAtValue ? prev : { storeId, savedAt: savedAtValue }
    })
  }, [])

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

  // The selected store, read by the reconnection (after an await)
  const selectedStoreRef = useRef(selectedStore)
  useEffect(() => {
    selectedStoreRef.current = selectedStore
  }, [selectedStore])
  // What the reconnection reads to know whether anything on screen is the copy saved on the device
  const startupRef = useRef<PosStartupStatus>('loading')
  const reconnectAnsweredRef = useRef(false)
  const storesSavedAtRef = useRef<string | null>(null)

  // Startup: one request for the stores and the chosen store's data. With no response it uses the copy saved on
  // the device (`decidePosDataSource`); a refusal never does. `reconnect` is the same request made when the network
  // comes back while the screen shows saved data: it keeps the store the person is on and never fails loudly
  const loadStartup = useCallback(
    async (mode: 'initial' | 'reconnect') => {
      // A reconnection does not raise the counter until it has an answer: if it fails, a store change that was in
      // flight must still land (the newer request wins only when this one has something to apply)
      const requestId = mode === 'initial' ? ++requestRef.current : requestRef.current
      const userId = await getQueueOwnerId()
      const currentStore = mode === 'reconnect' ? selectedStoreRef.current : null
      const rememberedStoreId = currentStore?.id ?? readRememberedPosStoreId(userId)
      const localShiftReference = rememberedStoreId
        ? (readLocalShift(userId, rememberedStoreId)?.clientReferenceId ?? null)
        : null

      // Taken before the call: an answer that comes back after a sign-out must not be saved (spec 4.5)
      const epoch = captureOfflineEpoch()
      let answer: PosStartup | null = null
      let reply: PosServerAnswer = 'no-response'
      try {
        const result = await getPosStartupAction({ rememberedStoreId, localShiftReference })
        if (!result.hasError && result.payload) {
          answer = result.payload
          reply = 'ok'
        } else {
          reply = 'refused'
        }
      } catch {
        // No connection or a server failure: the startup got no response
      }
      if (requestId !== requestRef.current) return

      ownerIdRef.current = userId
      if (!answer) {
        // A failed retry keeps what is on screen
        if (mode === 'reconnect') return

        if (reply === 'no-response') {
          const snapshot = userId ? await readPosStartupSnapshot(userId, rememberedStoreId) : null
          if (requestId !== requestRef.current) return

          const source = decidePosDataSource({
            answer: reply,
            snapshot: snapshot ? { ownerId: snapshot.ownerId, savedAt: snapshot.storesSavedAt } : null,
            currentOwnerId: userId,
          })
          if (source === 'snapshot' && snapshot) {
            const chosen = snapshot.stores.find((s) => s.id === snapshot.storeId) ?? null
            knownStoreIdRef.current = chosen?.id ?? null
            storesSavedAtRef.current = snapshot.storesSavedAt < snapshot.dataSavedAt ? snapshot.storesSavedAt : snapshot.dataSavedAt
            startupRef.current = 'ready'
            setOwnerId(userId)
            setStores(snapshot.stores)
            setStoresSavedAt(storesSavedAtRef.current)
            setStartup('ready')
            if (chosen) {
              commitStoreData({
                ...toStoreDataState(chosen.id, snapshot.data),
                source: 'snapshot',
                savedAt: snapshot.dataSavedAt,
              })
              setSelectedStore(chosen)
            } else {
              commitStoreData(null)
            }
            setIsLoadingStore(false)
            return
          }

          // Nothing usable saved: "connect once to have data saved"
          storesSavedAtRef.current = null
          startupRef.current = 'empty'
          setOwnerId(userId)
          setStartup('empty')
          commitStoreData(null)
          setIsLoadingStore(false)
          return
        }

        // The server answered with an error: as when the list of stores failed before: no store chosen, "Crear tienda"; the shift gets no seed
        startupRef.current = 'error'
        setOwnerId(userId)
        setStartup('error')
        commitStoreData(null)
        setIsLoadingStore(false)
        return
      }

      // A reconnection with a partial answer keeps what is on screen, as with a total failure. From the empty state
      // there is nothing on screen to keep: the answer is applied as the first startup would (no stores: "Crear tienda")
      if (mode === 'reconnect' && currentStore && (answer.dataError || !answer.data)) return
      // The retry button asks whether the server answered
      reconnectAnsweredRef.current = true

      const chosen = answer.storeId ? (answer.stores.find((s) => s.id === answer.storeId) ?? null) : null
      knownStoreIdRef.current = chosen?.id ?? null
      storesSavedAtRef.current = null
      startupRef.current = 'ready'
      // Good answer: keep it on the device for the next time there is no response (does not wait, writes only
      // if no sign-out started or ended meanwhile)
      void savePosStartupSnapshot(
        { ownerId: userId, epoch },
        { stores: answer.stores, storeId: answer.storeId, data: answer.dataError ? null : answer.data },
      )
      // One batch: the chosen store and its data arrive in the same render, so the shift hook
      // finds its seed and never asks on its own
      setOwnerId(userId)
      setStores(answer.stores)
      setStoresSavedAt(null)
      setStartup('ready')

      // Back online while on a store: stay on it (the person chose it); its data is replaced with the server's
      if (currentStore && answer.stores.some((s) => s.id === currentStore.id)) {
        if (chosen?.id === currentStore.id) {
          // Only now that there is data to apply: a store change in flight must land if this does not
          requestRef.current += 1
          commitStoreData(
            answer.data && !answer.dataError ? toStoreDataState(chosen.id, answer.data) : emptyStoreData(chosen.id, 'error'),
          )
        }
        return
      }

      if (mode === 'reconnect') requestRef.current += 1
      if (chosen) {
        commitStoreData(
          answer.data && !answer.dataError ? toStoreDataState(chosen.id, answer.data) : emptyStoreData(chosen.id, 'error'),
        )
        setSelectedStore(chosen)
      } else {
        commitStoreData(null)
      }
      setIsLoadingStore(false)
    },
    // The setters and `commitStoreData` are stable; the rest are refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useEffect(() => {
    void loadStartup('initial')
    // Runs once on mount (twice in StrictMode: the second request wins)
  }, [loadStartup])

  // The network came back while the screen shows saved data (or has none): ask again, without reloading the page.
  // Two signals say so: the browser's `online` event and the app's own connectivity state (`useConnectivity`, which
  // pings the server). The event can be missing (a page loaded while offline keeps `navigator.onLine` true, or the
  // Wi-Fi has no way out and then recovers), so the state change is the one that cannot be missed; one request at a time.
  const { isOnline } = useConnectivity()
  const wasOnlineRef = useRef(isOnline)
  const reconnectingRef = useRef(false)
  const reconnect = useCallback(() => {
    const showsSavedData = storeDataRef.current?.source === 'snapshot' || storesSavedAtRef.current !== null
    if (reconnectingRef.current) return
    if (startupRef.current !== 'empty' && !showsSavedData) return
    reconnectingRef.current = true
    void loadStartup('reconnect').finally(() => {
      reconnectingRef.current = false
    })
  }, [loadStartup])

  useEffect(() => {
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [reconnect])

  useEffect(() => {
    const wasOnline = wasOnlineRef.current
    wasOnlineRef.current = isOnline
    if (!wasOnline && isOnline) reconnect()
  }, [isOnline, reconnect])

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
      const epoch = captureOfflineEpoch()
      let data: PosStoreData | null = null
      let reply: PosServerAnswer = 'no-response'
      try {
        const result = await getPosStoreDataAction({ storeId: selectedStoreId, localShiftReference })
        if (!result.hasError && result.payload) {
          data = result.payload
          reply = 'ok'
        } else {
          reply = 'refused'
        }
      } catch {
        // Offline or no access: the store stays in `error`, the list of stores is kept
      }
      if (requestId !== requestRef.current) return
      if (data) {
        commitStoreData(toStoreDataState(selectedStoreId, data))
        void savePosStoreDataSnapshot({ ownerId: userId, epoch }, selectedStoreId, data)
        return
      }

      // No response: the copy saved for this store, if it is the same person's. A refusal never uses it
      if (reply === 'no-response' && userId) {
        const snapshot = await readPosStoreDataSnapshot(userId, selectedStoreId)
        if (requestId !== requestRef.current) return
        const source = decidePosDataSource({
          answer: reply,
          snapshot: snapshot ? { ownerId: snapshot.ownerId, savedAt: snapshot.savedAt } : null,
          currentOwnerId: userId,
        })
        if (source === 'snapshot' && snapshot) {
          commitStoreData({ ...toStoreDataState(selectedStoreId, snapshot.data), source: 'snapshot', savedAt: snapshot.savedAt })
          return
        }
      }
      commitStoreData(emptyStoreData(selectedStoreId, 'error'))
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
      // Taken before the call: an answer that comes back after a sign-out must not be saved (spec 4.5)
      const epoch = captureOfflineEpoch()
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
      if (!settled) return null
      const outcome: PosMethodsLoadOutcome = toPosMethodsOutcome(settled)

      if (outcome.status === 'rejected') {
        // No response: the methods saved for this branch, as a good answer marked as saved. A refusal (an answer
        // with an error) never gets here
        const userId = ownerIdRef.current
        const saved = userId ? await readPosMethodsSnapshot(userId, storeId, branchId) : null
        const source = decidePosDataSource({
          answer: 'no-response',
          snapshot: saved && userId ? { ownerId: userId, savedAt: saved.savedAt } : null,
          currentOwnerId: userId,
        })
        if (source === 'snapshot' && saved && storeDataRef.current?.storeId === storeId) {
          const fromSaved: PosMethodsLoadOutcome = {
            status: 'fulfilled',
            value: { hasError: false, message: '', payload: saved.rows },
            fromSavedAt: saved.savedAt,
          }
          return fromSaved
        }
        return outcome
      }

      if (!outcome.value.hasError && outcome.value.payload) {
        setMethodsSaved((prev) => (prev?.storeId === storeId ? null : prev))
        void savePosMethodsSnapshot({ ownerId: ownerIdRef.current, epoch }, storeId, branchId, outcome.value.payload)
      }
      return outcome
    },
    [reloadSections],
  )

  // The oldest `savedAt` among the parts shown from the device; null when everything is the server's
  const savedAt = useMemo(() => {
    const dates = [
      storesSavedAt,
      storeData?.source === 'snapshot' ? (storeData.savedAt ?? null) : null,
      methodsSaved && methodsSaved.storeId === storeData?.storeId ? methodsSaved.savedAt : null,
    ].filter((date): date is string => date !== null)
    return dates.length > 0 ? dates.sort()[0] : null
  }, [storesSavedAt, storeData, methodsSaved])

  // `true` when the server answered (and the answer was applied or kept); `false` when it did not (no network)
  const reloadStartup = useCallback(async () => {
    reconnectAnsweredRef.current = false
    await loadStartup('reconnect')
    return reconnectAnsweredRef.current
  }, [loadStartup])

  const value = useMemo<PosStartupContextValue>(
    () => ({ startup, stores, ownerId, savedAt, storeData, reloadBranches, refreshSaleNumber, refreshCheckoutData, setMethodsSavedAt, reloadStartup }),
    [startup, stores, ownerId, savedAt, storeData, reloadBranches, refreshSaleNumber, refreshCheckoutData, setMethodsSavedAt, reloadStartup],
  )

  return <PosStartupContext.Provider value={value}>{children}</PosStartupContext.Provider>
}
