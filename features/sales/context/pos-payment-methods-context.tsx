'use client'

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { POS_CHECKOUT_DATA_INTENT_RETRY_MS } from '@/features/sales/constants/pos'
import { useDeferredReady } from '@/features/sales/hooks/use-deferred-ready'
import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type {
  PosCheckoutFreshReason,
  PosPaymentMethodsContextValue,
  PosPaymentMethodsState,
} from '@/features/sales/types/pos-payment-methods.types'
import type { RefreshCheckoutDataInput } from '@/features/sales/types/pos-startup.types'
import { isPosCheckoutDataStale } from '@/features/sales/utils/is-pos-checkout-data-stale'
import { resolvePosMethodsLoad, type PosMethodsLoadOutcome } from '@/features/sales/utils/resolve-pos-methods-load'

export const PosPaymentMethodsContext = createContext<PosPaymentMethodsContextValue | null>(null)

const INITIAL_STATE: PosPaymentMethodsState = { key: null, status: 'loading', methods: null, loadedAt: null }

/** What a request is for: the key plus the two ids it is made of. */
interface MethodsTarget {
  key: string
  storeId: string
  branchId: string
}

/**
 * POS Payment Methods Provider
 *
 * The payment methods of the till's branch, loaded once in idle time and reused every time the
 * checkout opens (the state lives above the dialog, so closing and reopening asks for nothing).
 * It is a small state machine over one request path, `load('blocking' | 'quiet')`:
 * - one request in flight per key (`inFlightRef`: asking again while it is on its way is a no-op);
 * - an answer for an older request, or for a key that is no longer the current one, is dropped;
 * - a silent refresh that fails never downgrades a list that is `ready` (Q16).
 * The request is `refreshCheckoutData` of the startup provider: methods, settings and sale number
 * in one action. Fast-load spec 4.7.
 */
export function PosPaymentMethodsProvider({ children }: { children: React.ReactNode }) {
  const { selectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
  const { storeData, refreshCheckoutData, setMethodsSavedAt } = usePosStartup()
  const storeId = selectedStore?.id
  const branchId = selectedBranch?.id

  // The key exists only if the branch belongs to the store whose data is `ready`: during a store
  // change the selected branch is still the old store's, and that mix is never asked for
  const key =
    storeId &&
    branchId &&
    storeData &&
    storeData.storeId === storeId &&
    storeData.status === 'ready' &&
    storeData.branches.some((branch) => branch.id === branchId)
      ? `${storeId}:${branchId}`
      : null
  const target = useMemo<MethodsTarget | null>(
    () => (key && storeId && branchId ? { key, storeId, branchId } : null),
    [key, storeId, branchId],
  )

  const [state, setState] = useState<PosPaymentMethodsState>(INITIAL_STATE)
  // What the callbacks read after an await (the state ref is written where the state is published)
  const stateRef = useRef<PosPaymentMethodsState>(INITIAL_STATE)
  // Counter of requests: an answer that is not the latest one is dropped
  const requestRef = useRef(0)
  const inFlightRef = useRef<{ key: string; requestId: number } | null>(null)
  // Start time of the last silent request, per key (throttles the intent refreshes)
  const lastQuietAttemptRef = useRef<{ key: string; at: number } | null>(null)
  const targetRef = useRef<MethodsTarget | null>(null)
  const storeDataRef = useRef(storeData)
  const refreshRef = useRef<(input: RefreshCheckoutDataInput) => Promise<PosMethodsLoadOutcome | null>>(refreshCheckoutData)

  // Refs follow the latest render (in an effect, not while rendering). Declared before the
  // effects that read them
  useEffect(() => {
    targetRef.current = target
    storeDataRef.current = storeData
    refreshRef.current = refreshCheckoutData
  }, [target, storeData, refreshCheckoutData])

  const publish = useCallback((next: PosPaymentMethodsState) => {
    stateRef.current = next
    setState(next)
  }, [])

  // The startup did not bring the settings or the number (that part failed, or the store errored)
  const missingCheckoutData = useCallback(() => {
    const data = storeDataRef.current
    return !data || data.checkoutSettings === null || data.nextSaleNumber === null
  }, [])

  const load = useCallback(
    async (mode: 'blocking' | 'quiet', withCheckoutData: boolean) => {
      const current = targetRef.current
      if (!current) return
      const { key: requestKey, storeId: requestStoreId, branchId: requestBranchId } = current

      const requestId = ++requestRef.current
      inFlightRef.current = { key: requestKey, requestId }
      if (mode === 'blocking') {
        // Keeps this key's previous list while it loads (as «Reintentar» always did)
        const previous = stateRef.current.key === requestKey ? stateRef.current : null
        publish({
          key: requestKey,
          status: 'loading',
          methods: previous?.methods ?? null,
          loadedAt: previous?.loadedAt ?? null,
        })
      }

      let outcome: PosMethodsLoadOutcome | null
      try {
        outcome = await refreshRef.current({ storeId: requestStoreId, branchId: requestBranchId, withCheckoutData })
      } catch (reason) {
        outcome = { status: 'rejected', reason }
      }

      // First of all, on every answer (also the dropped and the silent ones that publish nothing)
      if (inFlightRef.current?.requestId === requestId) inFlightRef.current = null
      // An older request, a key that is no longer the current one, or an unmounted provider
      if (requestId !== requestRef.current || targetRef.current?.key !== requestKey) return
      // Nothing was asked (no data for that store)
      if (outcome === null) return

      const { status, methods } = resolvePosMethodsLoad(outcome)
      const latest = stateRef.current
      // A silent refresh that fails keeps the last real list and its age; the next refresh retries
      if (mode === 'quiet' && status !== 'ready' && latest.key === requestKey && latest.status === 'ready') return
      // Same for a silent refresh that only found the copy on the device: what is on screen is as good or better
      if (mode === 'quiet' && outcome.fromSavedAt && latest.key === requestKey && latest.status === 'ready') return
      // A list that came from the device (no response) is published as already stale: the next opening of the
      // checkout, or the network coming back, asks for the real one
      const loadedAt = status !== 'ready' ? null : outcome.fromSavedAt ? 0 : Date.now()
      publish({ key: requestKey, status, methods, loadedAt })
      // Only what is really on screen counts for the "saved data" strip
      setMethodsSavedAt?.(requestStoreId, status === 'ready' ? (outcome.fromSavedAt ?? null) : null)
    },
    [publish, setMethodsSavedAt],
  )

  // Asks only if nothing is on its way for this key and there is no usable state: the state is of
  // another key, or it is `loading` with no request (stuck: the key went to null mid-request and came back)
  const requestIfMissing = useCallback(() => {
    const current = targetRef.current
    if (!current) return
    if (inFlightRef.current?.key === current.key) return
    const latest = stateRef.current
    if (latest.key !== current.key || latest.status === 'loading') void load('blocking', missingCheckoutData())
  }, [load, missingCheckoutData])

  // Preload in idle time, with the store and the branch known (its own instance of the hook: a
  // store or branch change after the first time asks right away)
  const isIdle = useDeferredReady(!!storeId && !!branchId)
  useEffect(() => {
    if (!isIdle || !key) return
    requestIfMissing()
  }, [isIdle, key, requestIfMissing])

  // Nothing is published for a key that went away or by an unmounted provider
  useEffect(() => {
    if (key !== null) return
    requestRef.current++
    inFlightRef.current = null
  }, [key])
  useEffect(
    () => () => {
      requestRef.current++
      inFlightRef.current = null
    },
    [],
  )

  // Called from event handlers (opening the checkout, pointer / focus on «Cobrar»), never from an
  // effect, and it never waits: the checkout opens with what there is
  const ensureFresh = useCallback(
    (reason: PosCheckoutFreshReason = 'open') => {
      const current = targetRef.current
      if (!current) return
      // The checkout waits in `loading` for the same request, which brings the three parts
      if (inFlightRef.current?.key === current.key) return

      const latest = stateRef.current
      if (latest.key !== current.key || latest.status === 'loading') {
        void load('blocking', missingCheckoutData())
        return
      }

      // Silent request: an intent (pointer / focus) waits POS_CHECKOUT_DATA_INTENT_RETRY_MS after the
      // last one (good or bad), so a refresh that keeps failing is not asked on every pass. Opening
      // always can. The time is read here, in the handler, never while rendering
      const launchQuiet = () => {
        const now = Date.now()
        const last = lastQuietAttemptRef.current
        if (reason === 'intent' && last?.key === current.key && now - last.at < POS_CHECKOUT_DATA_INTENT_RETRY_MS) return
        lastQuietAttemptRef.current = { key: current.key, at: now }
        void load('quiet', true)
      }

      if (latest.status === 'ready') {
        // Stale, or fresh but the startup's settings / number are missing (Q13 fallback)
        if (isPosCheckoutDataStale(latest.loadedAt, Date.now()) || missingCheckoutData()) launchQuiet()
        return
      }
      // `error` / `offline`: opening retries in silence (the notice stays until a good answer); a
      // pointer passing by does not, or each pass with the network down would be a request
      if (reason === 'open') launchQuiet()
    },
    [load, missingCheckoutData],
  )

  // The network came back while the list on screen is the one saved on the device (`loadedAt: 0`): ask for the real one
  useEffect(() => {
    const onOnline = () => {
      if (stateRef.current.status === 'ready' && stateRef.current.loadedAt === 0) ensureFresh('open')
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [ensureFresh])

  const reload = useCallback(() => {
    if (!targetRef.current) return
    void load('blocking', true)
  }, [load])

  const value = useMemo<PosPaymentMethodsContextValue>(() => {
    // Another key's data is never read: it comes back as `loading`
    const current: PosPaymentMethodsState =
      key !== null && state.key === key ? state : { key, status: 'loading', methods: null, loadedAt: null }
    return { ...current, ensureFresh, reload }
  }, [state, key, ensureFresh, reload])

  return <PosPaymentMethodsContext.Provider value={value}>{children}</PosPaymentMethodsContext.Provider>
}
