/**
 * useMyCashShift with a startup seed (fast-load stage 2, spec 6.1, "table of the seed")
 *
 * One case per row of the table, in three layers:
 * 1. `resolvePosCashShiftSeed` (pure): what the provider tells the hook for each situation;
 * 2. `useMyCashShift(storeId, { seed })`: what the hook does with each kind of seed (waits,
 *    settles from the answer, takes its failure path, discards another store's seed, uses a
 *    seed once per store, never uses it in `refresh`), and without `seed` it is the hook of always;
 * 3. the real chain (`PosStartupProvider` -> `resolvePosCashShiftSeed` -> `PosCashShiftProvider`):
 *    the startup's answer is used with no request of its own, a reload of the branches or of the
 *    sale number never puts the shift back to "loading", and the "Obligatorio" sale gate opens when
 *    the startup or the store change fails (it never waits for ever).
 *
 * Note: `reloadBranches` after a store whose data failed leaves `branchesStatus = 'error'`
 * (open minor finding of the code review); it is not tested here as correct.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


import {
  deferred,
  errorResponse,
  makeShiftResult,
  makeStartup,
  makeStore,
  makeStoreData,
  okResponse,
  OPEN_SHIFT,
} from '@/__tests__/helpers/pos-startup-fixtures'
import { render } from '@/__tests__/helpers/render-with-intl'
import type {
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  PosCashShiftSeed,
} from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosStartup, PosStoreData, PosStoreDataState } from '@/features/sales/types/pos-startup.types'

import type { ReactNode } from 'react'

const USER_ID = 'user-1'
const STORE_A = makeStore('store-a')
const STORE_B = makeStore('store-b')
const FLAG_STORES = ['store-a', 'store-b']

let actionImpl: (storeId: string) => Promise<ServerResponse<GetMyCashShiftResult>> = async () => okResponse(makeShiftResult())
const getMyCashShiftAction = mock((storeId: string, askedReference?: string) => {
  void askedReference
  return actionImpl(storeId)
})
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({ getMyCashShiftAction }))
mock.module('@/features/cash-registers/utils/is-cash-registers-available', () => ({
  isCashRegistersAvailable: (storeId: string) => FLAG_STORES.includes(storeId),
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

const toasts: { kind: string; message: string }[] = []
mock.module('sonner', () => ({
  toast: {
    error: (message: string) => { toasts.push({ kind: 'error', message }) },
    success: (message: string) => { toasts.push({ kind: 'success', message }) },
    warning: (message: string) => { toasts.push({ kind: 'warning', message }) },
    info: (message: string) => { toasts.push({ kind: 'info', message }) },
  },
}))

let startupImpl: () => Promise<ServerResponse<PosStartup>>
const getPosStartupAction = mock(() => startupImpl())
let storeDataImpl: (input: { storeId: string; sections?: string[] }) => Promise<ServerResponse<PosStoreData>>
const getPosStoreDataAction = mock((input: { storeId: string; sections?: string[] }) => storeDataImpl(input))
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }))

const REQUIRED_RESULT = makeShiftResult({ settings: { mode: 'REQUIRED', blindClose: false } })
const withShift = (shift: GetMyCashShiftResult['shift']) => makeShiftResult({ shift })

function storeDataState(overrides: Partial<PosStoreDataState> = {}): PosStoreDataState {
  return {
    storeId: STORE_A.id,
    status: 'ready',
    branches: [],
    branchesStatus: 'ready',
    checkoutSettings: null,
    nextSaleNumber: null,
    shiftSeed: { result: withShift(OPEN_SHIFT), askedReference: null },
    ...overrides,
  }
}

function storeLocalShift(storeId: string, reference: string) {
  window.localStorage.setItem(
    `pos:cashShift:${USER_ID}:${storeId}`,
    JSON.stringify({ savedAt: 1, data: { ...REQUIRED_RESULT, shift: { ...OPEN_SHIFT, clientReferenceId: reference } } }),
  )
}

beforeEach(() => {
  window.localStorage.clear()
  getMyCashShiftAction.mockClear()
  getPosStartupAction.mockClear()
  getPosStoreDataAction.mockClear()
  toasts.length = 0
  actionImpl = async () => okResponse(makeShiftResult())
  startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_A.id, { shift: withShift(OPEN_SHIFT) }))
  storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { shift: makeShiftResult() }))
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

// ---------------------------------------------------------------------------------------------
// 1. The table: what the provider computes
// ---------------------------------------------------------------------------------------------
describe('resolvePosCashShiftSeed (the table of the seed)', () => {
  async function resolve(storeId: string | undefined, storeData: PosStoreDataState | null) {
    const { resolvePosCashShiftSeed } = await import('@/features/sales/utils/resolve-pos-cash-shift-seed')
    return resolvePosCashShiftSeed(storeId, storeData)
  }

  it('row "startup failed as a whole (no store chosen)": no store, no seed', async () => {
    expect(await resolve(undefined, null)).toBeUndefined()
    expect(await resolve(undefined, storeDataState())).toBeUndefined()
  })

  it('row "store chosen, its data not arrived yet": "pending"', async () => {
    expect(await resolve(STORE_A.id, null)).toBe('pending')
  })

  it('row "store change in progress" (data in "loading"): "pending"', async () => {
    expect(await resolve(STORE_A.id, storeDataState({ status: 'loading' }))).toBe('pending')
  })

  it('row "the data is of another store": "pending", never the other store\'s shift', async () => {
    expect(await resolve(STORE_B.id, storeDataState({ storeId: STORE_A.id }))).toBe('pending')
  })

  it('row "arrived and the shift part is ok": the answer and the reference that was asked', async () => {
    const result = withShift(OPEN_SHIFT)
    expect(await resolve(STORE_A.id, storeDataState({ shiftSeed: { result, askedReference: 'ref-1' } }))).toEqual({
      storeId: STORE_A.id,
      result,
      askedReference: 'ref-1',
    })
  })

  it('row "arrived and the shift part failed (or the store has no cash registers)": result null', async () => {
    expect(await resolve(STORE_A.id, storeDataState({ shiftSeed: { result: null, askedReference: null } }))).toEqual({
      storeId: STORE_A.id,
      result: null,
      askedReference: null,
    })
  })

  it('row "startup with dataError" and row "store change rejected or answered an error": result null, even with data left', async () => {
    const left = { result: withShift(OPEN_SHIFT), askedReference: 'ref-1' }
    expect(await resolve(STORE_A.id, storeDataState({ status: 'error', shiftSeed: left }))).toEqual({
      storeId: STORE_A.id,
      result: null,
      askedReference: null,
    })
  })
})

// ---------------------------------------------------------------------------------------------
// 2. The hook with a seed
// ---------------------------------------------------------------------------------------------
describe('useMyCashShift with a seed', () => {
  async function renderShift(initial: { storeId: string | undefined; seed?: PosCashShiftSeed }) {
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const onLocalShiftClosed = mock(() => {})
    const view = renderHook(
      ({ storeId, seed }: { storeId: string | undefined; seed?: PosCashShiftSeed }) =>
        useMyCashShift(storeId, { onLocalShiftClosed, ...(seed === undefined ? {} : { seed }) }),
      { initialProps: initial },
    )
    return { ...view, onLocalShiftClosed }
  }

  const seedFor = (storeId: string, result: GetMyCashShiftResult | null, askedReference: string | null = null): PosCashShiftSeed => ({
    storeId,
    result,
    askedReference,
  })

  it('without a seed it is the hook of always: its own request, "loading" then "ready"', async () => {
    actionImpl = async () => okResponse(withShift(OPEN_SHIFT))
    const { result } = await renderShift({ storeId: STORE_A.id })

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(getMyCashShiftAction).toHaveBeenCalledTimes(1)
    expect(getMyCashShiftAction).toHaveBeenCalledWith(STORE_A.id)
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
  })

  it('"pending": "loading" and no request of its own, for as long as it lasts', async () => {
    const { result } = await renderShift({ storeId: STORE_A.id, seed: 'pending' })

    expect(result.current.status).toBe('loading')
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })
    expect(result.current.status).toBe('loading')
    expect(result.current.data).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('a seed with the answer: skips the action and settles "ready" with that answer (and keeps the device copy)', async () => {
    const { result } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
    // Same path as a fetched answer: the copy kept for a POS that starts without connection
    expect(window.localStorage.getItem(`pos:cashShift:${USER_ID}:${STORE_A.id}`)).not.toBeNull()
  })

  it('"pending" then the seed: the answer is used with no request', async () => {
    const { result, rerender } = await renderShift({ storeId: STORE_A.id, seed: 'pending' })
    expect(result.current.status).toBe('loading')

    rerender({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('a seed with `result: null` and no device copy: the failure path of today, "unavailable"', async () => {
    const { result } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, null) })

    await waitFor(() => expect(result.current.status).toBe('unavailable'))
    expect(result.current.data).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('a seed with `result: null` and a device copy: "error" with the copy (the POS keeps selling with the shift it had)', async () => {
    storeLocalShift(STORE_A.id, 'ref-local')
    const { result } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, null) })

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.data?.shift?.clientReferenceId).toBe('ref-local')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('the seed carries the device-local shift check: a shift the server says is closed is dropped and the cashier is told', async () => {
    storeLocalShift(STORE_A.id, 'ref-local')
    const closed = makeShiftResult({ settings: { mode: 'REQUIRED', blindClose: false }, shift: null, localShiftClosed: true })
    const { result, onLocalShiftClosed } = await renderShift({
      storeId: STORE_A.id,
      seed: seedFor(STORE_A.id, closed, 'ref-local'),
    })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()
    expect(onLocalShiftClosed).toHaveBeenCalledTimes(1)
    expect(JSON.parse(window.localStorage.getItem(`pos:cashShift:${USER_ID}:${STORE_A.id}`) ?? '{}').data?.shift ?? null).toBeNull() // the copy stays (row 28), without the shift
  })

  it('a seed with another `storeId` is discarded: it is treated as "pending" (no request, no data)', async () => {
    const { result } = await renderShift({ storeId: STORE_B.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })

    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })
    expect(result.current.status).toBe('loading')
    expect(result.current.data).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('a seed for another store, and then the right one: only the right one is used', async () => {
    const { result, rerender } = await renderShift({ storeId: STORE_B.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    rerender({ storeId: STORE_B.id, seed: seedFor(STORE_B.id, makeShiftResult()) })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('a seed is used once per store: a later seed for the same store does not replace what the hook has', async () => {
    const { result, rerender } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })
    await waitFor(() => expect(result.current.status).toBe('ready'))

    rerender({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, makeShiftResult()) })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })

    expect(result.current.status).toBe('ready')
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('a store change: the old store\'s data is not shown while the new seed is pending, then the new seed applies', async () => {
    const { result, rerender } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })
    await waitFor(() => expect(result.current.data?.shift?.shiftId).toBe('shift-1'))

    rerender({ storeId: STORE_B.id, seed: 'pending' })
    expect(result.current.data).toBeNull()
    expect(result.current.status).toBe('loading')

    rerender({ storeId: STORE_B.id, seed: seedFor(STORE_B.id, makeShiftResult()) })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('`refresh` never uses the seed: it asks the action (with the device reference when there is one)', async () => {
    const { result } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, makeShiftResult()) })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    actionImpl = async () => okResponse(withShift(OPEN_SHIFT))

    let fresh: GetMyCashShiftResult | null = null
    await act(async () => { fresh = await result.current.refresh() })

    expect(getMyCashShiftAction).toHaveBeenCalledTimes(1)
    expect(getMyCashShiftAction).toHaveBeenCalledWith(STORE_A.id)
    expect((fresh as GetMyCashShiftResult | null)?.shift?.shiftId).toBe('shift-1')
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
  })

  it('`setLocalShift` works on the state the seed produced', async () => {
    const { result } = await renderShift({ storeId: STORE_A.id, seed: seedFor(STORE_A.id, withShift(OPEN_SHIFT)) })
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => { result.current.setLocalShift?.(null) })

    expect(result.current.data?.shift).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('outside the release flag a seed changes nothing: never asks, "unavailable"', async () => {
    const { result } = await renderShift({ storeId: 'real-store', seed: seedFor('real-store', withShift(OPEN_SHIFT)) })

    expect(result.current.status).toBe('unavailable')
    expect(result.current.data).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('without a store the seed is none and the hook is "unavailable"', async () => {
    const { result } = await renderShift({ storeId: undefined })
    expect(result.current.status).toBe('unavailable')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------------------------
// 3. The real chain: startup provider -> seed -> shift provider
// ---------------------------------------------------------------------------------------------
describe('startup provider + shift provider (the sale gate)', () => {
  interface Snapshot {
    shift: PosCashShiftContextValue
    storeId: string | undefined
    storeDataStatus: string | undefined
  }

  async function renderChain() {
    const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
    const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
    const { PosCashShiftProvider } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { usePosCashShift } = await import('@/features/cash-registers/hooks/use-pos-cash-shift')
    const { usePosStartup } = await import('@/features/sales/hooks/use-pos-startup')
    const { useSelectedStore } = await import('@/features/sales/hooks/use-selected-store')
    const { resolvePosCashShiftSeed } = await import('@/features/sales/utils/resolve-pos-cash-shift-seed')

    const log: Snapshot[] = []
    const handles: { startup: ReturnType<typeof usePosStartup> | null; store: ReturnType<typeof useSelectedStore> | null } = {
      startup: null,
      store: null,
    }
    function Probe() {
      const shift = usePosCashShift()
      const startup = usePosStartup()
      const store = useSelectedStore()
      handles.startup = startup
      handles.store = store
      log.push({ shift, storeId: store.selectedStore?.id, storeDataStatus: startup.storeData?.status })
      return null
    }
    // The same wiring as `PosPageContentBody`
    function Body({ children }: { children: ReactNode }) {
      const { selectedStore } = useSelectedStore()
      const { storeData } = usePosStartup()
      const seed = resolvePosCashShiftSeed(selectedStore?.id, storeData)
      return <PosCashShiftProvider storeId={selectedStore?.id} seed={seed}>{children}</PosCashShiftProvider>
    }
    render(
      <SelectedStoreProvider>
        <PosStartupProvider>
          <Body><Probe /></Body>
        </PosStartupProvider>
      </SelectedStoreProvider>,
    )
    const last = () => log[log.length - 1]
    return { log, last, handles }
  }

  it('the startup\'s answer is the shift: no `getMyCashShiftAction` at all, ready with the shift', async () => {
    const { last } = await renderChain()

    await waitFor(() => expect(last().shift.status).toBe('ready'))
    expect(last().shift.shift?.shiftId).toBe('shift-1')
    expect(last().shift.cashShiftId).toBe('shift-1')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
  })

  it('a store whose startup answer says "Obligatorio" without a shift: blocked, gate closed (not pending)', async () => {
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { shift: REQUIRED_RESULT }))
    const { last } = await renderChain()

    await waitFor(() => expect(last().shift.status).toBe('ready'))
    expect(last().shift.isSaleBlocked).toBe(true)
    expect(last().shift.isSaleGatePending).toBe(false)
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('"Obligatorio" remembered and the startup answers: the gate is not left pending and the hook never asks on its own', async () => {
    window.localStorage.setItem(`pos:cashMode:${STORE_A.id}`, 'REQUIRED')
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { shift: withShift(OPEN_SHIFT) }))
    const { last } = await renderChain()

    await waitFor(() => expect(last().shift.status).toBe('ready'))
    expect(last().shift.isSaleGatePending).toBe(false)
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('"Obligatorio" remembered + the startup fails as a whole: no store, the shift is "unavailable", the gate is open', async () => {
    window.localStorage.setItem(`pos:cashMode:${STORE_A.id}`, 'REQUIRED')
    window.localStorage.setItem(`pos:lastStore:${USER_ID}`, STORE_A.id)
    startupImpl = async () => { throw new Error('Failed to fetch') }
    const { last, handles } = await renderChain()

    await waitFor(() => expect(handles.startup?.startup).toBe('empty')) // no answer and nothing saved on the device
    expect(last().storeId).toBeUndefined()
    expect(last().shift.status).toBe('unavailable')
    expect(last().shift.isSaleGatePending).toBe(false)
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('"Obligatorio" remembered + the startup answers `dataError`: the gate is open (result null), not pending for ever', async () => {
    window.localStorage.setItem(`pos:cashMode:${STORE_A.id}`, 'REQUIRED')
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { dataError: true }))
    const { last } = await renderChain()

    await waitFor(() => expect(last().storeDataStatus).toBe('error'))
    await waitFor(() => expect(last().shift.status).not.toBe('loading'))
    expect(last().shift.status).toBe('unavailable')
    expect(last().shift.isSaleGatePending).toBe(false)
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('"Obligatorio" remembered + the STORE CHANGE fails: the gate waits while the answer is on its way, then it opens', async () => {
    window.localStorage.setItem(`pos:cashMode:${STORE_B.id}`, 'REQUIRED')
    const { last, handles } = await renderChain()
    await waitFor(() => expect(last().shift.status).toBe('ready'))
    const gate = deferred<ServerResponse<PosStoreData>>()
    storeDataImpl = () => gate.promise

    act(() => { handles.store?.setSelectedStore(STORE_B) })

    await waitFor(() => expect(last().storeId).toBe('store-b'))
    expect(last().shift.status).toBe('loading')
    expect(last().shift.isSaleGatePending).toBe(true)

    await act(async () => { gate.reject(new Error('Failed to fetch')) })

    await waitFor(() => expect(last().storeDataStatus).toBe('error'))
    await waitFor(() => expect(last().shift.status).toBe('unavailable'))
    expect(last().shift.isSaleGatePending).toBe(false)
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('"Obligatorio" remembered + the store change is answered with an error: the gate opens too', async () => {
    window.localStorage.setItem(`pos:cashMode:${STORE_B.id}`, 'REQUIRED')
    const { last, handles } = await renderChain()
    await waitFor(() => expect(last().shift.status).toBe('ready'))
    storeDataImpl = async () => errorResponse()

    act(() => { handles.store?.setSelectedStore(STORE_B) })

    await waitFor(() => expect(last().storeDataStatus).toBe('error'))
    await waitFor(() => expect(last().shift.status).toBe('unavailable'))
    expect(last().shift.isSaleGatePending).toBe(false)
  })

  it('a store change that succeeds: the new store\'s shift (from `getPosStoreDataAction`), never the old one\'s, no own request', async () => {
    storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { shift: makeShiftResult() }))
    const { last, handles } = await renderChain()
    await waitFor(() => expect(last().shift.shift?.shiftId).toBe('shift-1'))

    act(() => { handles.store?.setSelectedStore(STORE_B) })

    await waitFor(() => expect(last().storeId).toBe('store-b'))
    await waitFor(() => expect(last().shift.status).toBe('ready'))
    expect(last().shift.shift).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('`refreshSaleNumber` and `reloadBranches` never put the shift back to "loading" and never ask the shift', async () => {
    const { log, last, handles } = await renderChain()
    await waitFor(() => expect(last().shift.status).toBe('ready'))
    const readyAt = log.length
    storeDataImpl = async ({ storeId, sections }) =>
      okResponse(
        sections?.includes('branches')
          ? { storeId, branches: { ok: true, value: [] } }
          : { storeId, nextSaleNumber: { ok: true, value: 8 } },
      )

    await act(async () => { await handles.startup?.refreshSaleNumber() })
    act(() => { handles.startup?.reloadBranches() })
    await waitFor(() => expect(handles.startup?.storeData?.branchesStatus).toBe('ready'))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })

    expect(handles.startup?.storeData?.nextSaleNumber).toBe(8)
    expect(log.length).toBeGreaterThan(readyAt)
    expect(log.slice(readyAt).every((s) => s.shift.status === 'ready')).toBe(true)
    expect(last().shift.shift?.shiftId).toBe('shift-1')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('the shift refresh (after opening or closing a register) still asks the server, with the startup mounted', async () => {
    const { last } = await renderChain()
    await waitFor(() => expect(last().shift.status).toBe('ready'))
    actionImpl = async () => okResponse(makeShiftResult({ shift: null }))

    await act(async () => { await last().shift.refresh() })

    expect(getMyCashShiftAction).toHaveBeenCalledTimes(1)
    expect(last().shift.shift).toBeNull()
    expect(last().shift.status).toBe('ready')
  })
})
