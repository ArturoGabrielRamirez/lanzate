/**
 * PosPaymentMethodsProvider (fast-load stage 9b, spec 4.7, 6.6 and 8.1)
 *
 * The REAL provider. What it reads from outside is a fixture the test moves (`ctl`): the selected
 * store and branch, the startup's `storeData`, the idle moment of `useDeferredReady`, and
 * `refreshCheckoutData` (one mock that every request goes through, answered when the test says). The
 * clock is `Date.now`, replaced by a number the test advances (the age of the data is read there).
 *
 * - the key (`store:branch`) exists only with the store's data `ready` and the branch among its
 *   branches (never "new store : old branch"); no request before it, none with `loading` / `error`;
 * - preload once when the grid is idle, reused when the checkout opens; a store or branch change asks
 *   again and never exposes the other key's list; one request in flight per key;
 * - A -> B -> A: the answer of another key or of an older request is dropped; `inFlightRef` is clean
 *   after a dropped answer and after a silent one; `loading` with no request recovers;
 * - Q16: a silent refresh that fails keeps a `ready` list, a blocking one does not;
 * - freshness: under 10 minutes nothing, over 10 one silent request (status never `loading`),
 *   exactly 10 nothing; `error` / `offline` retry in silence on open, never on intent;
 * - the intent throttle (60 s per key): an intent does not repeat a silent request, opening can;
 * - cleanup on unmount, StrictMode double mount.
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { StrictMode, type ReactNode } from 'react'

import { makeCheckoutSettings } from '@/__tests__/helpers/pos-startup-fixtures'
import { POS_CHECKOUT_DATA_INTENT_RETRY_MS, POS_CHECKOUT_DATA_MAX_AGE_MS } from '@/features/sales/constants/pos'
import type { PosCheckoutFreshReason, PosPaymentMethodsContextValue } from '@/features/sales/types/pos-payment-methods.types'
import type { PosStoreDataState, RefreshCheckoutDataInput } from '@/features/sales/types/pos-startup.types'
import type { PosMethodsLoadOutcome } from '@/features/sales/utils/resolve-pos-methods-load'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

// --- What the provider reads, per test ---
interface Fixture {
  store: { id: string } | null
  branch: { id: string } | null
  storeData: PosStoreDataState | null
  idle: boolean
}
const ctl: Fixture = { store: null, branch: null, storeData: null, idle: false }
const idleArgs: boolean[] = []

let impl: (input: RefreshCheckoutDataInput) => Promise<PosMethodsLoadOutcome | null>
const refreshCheckoutData = mock((input: RefreshCheckoutDataInput) => impl(input))

mock.module('@/features/sales/hooks/use-selected-store', () => ({
  useSelectedStore: () => ({ selectedStore: ctl.store, setSelectedStore: () => {} }),
}))
mock.module('@/features/sales/hooks/use-selected-branch', () => ({
  useSelectedBranch: () => ({ selectedBranch: ctl.branch, setSelectedBranch: () => {} }),
}))
mock.module('@/features/sales/hooks/use-pos-startup', () => ({
  usePosStartup: () => ({ storeData: ctl.storeData, refreshCheckoutData }),
}))
mock.module('@/features/sales/hooks/use-deferred-ready', () => ({
  useDeferredReady: (ready: boolean) => {
    idleArgs.push(ready)
    return ctl.idle
  },
}))

// --- Builders ---
const T0 = 1_700_000_000_000
let clock = T0

function methodsList(...names: string[]): BranchPaymentMethodRow[] {
  return names.map((method) => ({ id: method, method, customKey: null, label: null, isEnabled: true })) as unknown as BranchPaymentMethodRow[]
}
const LIST_A = methodsList('CASH', 'CARD')
const LIST_B = methodsList('CASH', 'TRANSFER')
const LIST_C = methodsList('CASH')

const ok = (list: BranchPaymentMethodRow[]): PosMethodsLoadOutcome => ({
  status: 'fulfilled',
  value: { hasError: false, message: 'success', payload: list },
})
const failedResponse: PosMethodsLoadOutcome = {
  status: 'fulfilled',
  value: { hasError: true, message: 'global.errors.unexpected', payload: null },
}
const rejected: PosMethodsLoadOutcome = { status: 'rejected', reason: new Error('Failed to fetch') }

interface StoreDataOptions {
  status?: 'loading' | 'ready' | 'error'
  branches?: string[]
  settings?: boolean
  number?: boolean
}
function storeDataFor(storeId: string, { status = 'ready', branches = ['b1', 'b2'], settings = true, number = true }: StoreDataOptions = {}): PosStoreDataState {
  const isReady = status === 'ready'
  return {
    storeId,
    status,
    branches: isReady ? branches.map((id) => ({ id, name: id, isMain: false, supportsDelivery: false, supportsPickup: true })) : [],
    branchesStatus: isReady ? 'ready' : status === 'loading' ? 'loading' : 'error',
    checkoutSettings: isReady && settings ? makeCheckoutSettings(storeId) : null,
    nextSaleNumber: isReady && number ? 7 : null,
    shiftSeed: { result: null, askedReference: null },
  }
}

function deferredOutcome() {
  let resolve!: (value: PosMethodsLoadOutcome | null) => void
  const promise = new Promise<PosMethodsLoadOutcome | null>((res) => { resolve = res })
  return { promise, resolve }
}

/** Every request goes to the next gate (the test resolves them in the order it wants). */
function gated() {
  const gates: Array<ReturnType<typeof deferredOutcome>> = []
  impl = () => {
    const gate = deferredOutcome()
    gates.push(gate)
    return gate.promise
  }
  return gates
}

const calls = () => refreshCheckoutData.mock.calls.map((call) => call[0])

// --- Rendering ---
interface Seen {
  key: string | null
  status: string
  methods: BranchPaymentMethodRow[] | null
  loadedAt: number | null
}
let seen: Seen[] = []

async function renderProvider({ strict = false }: { strict?: boolean } = {}) {
  const { PosPaymentMethodsProvider } = await import('@/features/sales/context/pos-payment-methods-context')
  const { usePosPaymentMethods } = await import('@/features/sales/hooks/use-pos-payment-methods')
  const wrapper = ({ children }: { children: ReactNode }) =>
    strict ? (
      <StrictMode><PosPaymentMethodsProvider>{children}</PosPaymentMethodsProvider></StrictMode>
    ) : (
      <PosPaymentMethodsProvider>{children}</PosPaymentMethodsProvider>
    )
  // Inside an async `act`, so what the first effects launch (and their instant answers) is flushed in it
  let view!: ReturnType<typeof renderHook<PosPaymentMethodsContextValue, unknown>>
  await act(async () => {
    view = renderHook(
      () => {
        const value = usePosPaymentMethods()
        seen.push({ key: value.key, status: value.status, methods: value.methods, loadedAt: value.loadedAt })
        return value
      },
      { wrapper },
    )
  })
  return view
}
type View = Awaited<ReturnType<typeof renderProvider>>

/** The page changed what the provider reads: render again (the provider is the wrapper of the hook). */
function update(view: View, patch: Partial<Fixture>) {
  Object.assign(ctl, patch)
  return act(async () => { view.rerender() })
}

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
const ensure = (view: View, reason?: PosCheckoutFreshReason) => act(async () => { view.result.current.ensureFresh(reason) })
const reloadNow = (view: View) => act(async () => { view.result.current.reload() })
const resolveGate = (gate: ReturnType<typeof deferredOutcome>, outcome: PosMethodsLoadOutcome | null) =>
  act(async () => { gate.resolve(outcome); await new Promise((resolve) => setTimeout(resolve, 0)) })
const advance = (ms: number) => { clock += ms }

/** Store A, branch b1, store data ready, the grid idle: the provider preloads and ends `ready` with LIST_A. */
async function readyProvider(options: { storeData?: PosStoreDataState; strict?: boolean } = {}) {
  Object.assign(ctl, {
    store: { id: 'store-a' },
    branch: { id: 'b1' },
    storeData: options.storeData ?? storeDataFor('store-a'),
    idle: true,
  })
  impl = async () => ok(LIST_A)
  const view = await renderProvider({ strict: options.strict })
  await settle()
  expect(view.result.current.status).toBe('ready')
  refreshCheckoutData.mockClear()
  return view
}

let nowSpy: ReturnType<typeof spyOn>
beforeEach(() => {
  clock = T0
  nowSpy = spyOn(Date, 'now').mockImplementation(() => clock)
  Object.assign(ctl, { store: null, branch: null, storeData: null, idle: false })
  idleArgs.length = 0
  seen = []
  refreshCheckoutData.mockClear()
  impl = async () => ok(LIST_A)
})
afterEach(() => {
  cleanup()
  nowSpy.mockRestore()
})

describe('PosPaymentMethodsProvider: the key and the first request', () => {
  it('no request before the grid is idle; once idle, exactly one, with only the methods when the startup brought settings and number', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: false })
    const view = await renderProvider()
    await settle()

    expect(calls()).toHaveLength(0)
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()

    await update(view, { idle: true })
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: false }])
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
    expect(view.result.current.key).toBe('store-a:b1')
    expect(view.result.current.loadedAt).toBe(T0)
  })

  it('the preload asks for the settings and the number too when the startup did not bring them', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a', { settings: false }), idle: true })
    await renderProvider()
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: true }])
  })

  it('the idle hook is asked for readiness only with a store and a branch', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: null, storeData: storeDataFor('store-a'), idle: false })
    const view = await renderProvider()
    expect(idleArgs.every((ready) => ready === false)).toBe(true)

    idleArgs.length = 0
    await update(view, { branch: { id: 'b1' } })
    expect(idleArgs.at(-1)).toBe(true)
  })

  it.each([
    ['no store selected', { store: null, branch: { id: 'b1' }, storeData: storeDataFor('store-a') }],
    ['no branch selected', { store: { id: 'store-a' }, branch: null, storeData: storeDataFor('store-a') }],
    ['no store data yet', { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: null }],
    ['the store data is loading', { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a', { status: 'loading' }) }],
    ['the store data failed (error)', { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a', { status: 'error' }) }],
    ['the branch is not one of the store\'s branches', { store: { id: 'store-a' }, branch: { id: 'ghost' }, storeData: storeDataFor('store-a') }],
  ] as const)('no request, even when idle, with %s: `loading`, no key', async (_name, fixture) => {
    Object.assign(ctl, fixture, { idle: true })
    const view = await renderProvider()
    await settle()
    await ensure(view, 'open')
    await ensure(view, 'intent')
    await reloadNow(view)
    await settle()

    expect(calls()).toHaveLength(0)
    expect(view.result.current.key).toBeNull()
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()
  })

  it('"new store : old branch" is never asked: the store changed but its data (and its branches) have not arrived', async () => {
    const view = await readyProvider()
    // The person picks store B: the selected store is B at once, the branch is still A's `b1`,
    // and the startup holds B's data as `loading` (empty) or still A's data
    await update(view, { store: { id: 'store-b' } })
    await settle()
    await update(view, { storeData: storeDataFor('store-b', { status: 'loading' }) })
    await settle()
    await ensure(view, 'open')

    expect(calls()).toHaveLength(0)
    expect(view.result.current.key).toBeNull()
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()

    // B's data arrives: `b1` is not B's branch (the branch sync has not moved yet): still nothing
    await update(view, { storeData: storeDataFor('store-b', { branches: ['x1', 'x2'] }) })
    await settle()
    await ensure(view, 'open')
    expect(calls()).toHaveLength(0)
    expect(view.result.current.key).toBeNull()

    // The branch of B is selected: now, and only now, the key exists and it is asked once
    await update(view, { branch: { id: 'x1' } })
    await settle()
    expect(calls()).toEqual([{ storeId: 'store-b', branchId: 'x1', withCheckoutData: false }])
    expect(view.result.current.key).toBe('store-b:x1')
    expect(seen.every((entry) => entry.key !== 'store-b:b1')).toBe(true)
  })

  it('the startup holding another store\'s data (storeId differs) gives no key', async () => {
    Object.assign(ctl, { store: { id: 'store-b' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const view = await renderProvider()
    await settle()

    expect(calls()).toHaveLength(0)
    expect(view.result.current.key).toBeNull()
  })
})

describe('PosPaymentMethodsProvider: the preload and the reuse', () => {
  it('opening the checkout after the preload asks for nothing (and closing and opening again neither)', async () => {
    const view = await readyProvider()

    await ensure(view, 'open')
    await ensure(view, 'open')
    await ensure(view, 'intent')
    await settle()

    expect(calls()).toHaveLength(0)
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
  })

  it('opening before the idle moment launches the request, and the idle moment does not repeat it', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: false })
    const gates = gated()
    const view = await renderProvider()

    await ensure(view, 'open')
    expect(calls()).toHaveLength(1)
    // The checkout waits in `loading` for that same request
    expect(view.result.current.status).toBe('loading')

    await update(view, { idle: true })
    await settle()
    expect(calls()).toHaveLength(1)

    await resolveGate(gates[0], ok(LIST_A))
    expect(calls()).toHaveLength(1)
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
  })

  it('opening while the preload is in flight does not duplicate it', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const gates = gated()
    const view = await renderProvider()
    await settle()
    expect(calls()).toHaveLength(1)

    await ensure(view, 'open')
    await ensure(view, 'intent')
    await ensure(view, 'open')
    expect(calls()).toHaveLength(1)

    await resolveGate(gates[0], ok(LIST_A))
    expect(view.result.current.status).toBe('ready')
    expect(calls()).toHaveLength(1)
  })

  it('ensureFresh and reload keep their identity across renders and publications', async () => {
    const view = await readyProvider()
    const { ensureFresh, reload } = view.result.current

    await update(view, {})
    await reloadNow(view)
    await settle()

    expect(view.result.current.ensureFresh).toBe(ensureFresh)
    expect(view.result.current.reload).toBe(reload)
  })
})

describe('PosPaymentMethodsProvider: a change of store or branch', () => {
  it('a branch change asks again at once, shows `loading` with no list in the meantime, and ends on the new list', async () => {
    const view = await readyProvider()
    const gates = gated()

    await update(view, { branch: { id: 'b2' } })
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b2', withCheckoutData: false }])
    expect(view.result.current.key).toBe('store-a:b2')
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()
    // The previous branch's list never showed under the new key
    expect(seen.filter((entry) => entry.key === 'store-a:b2').every((entry) => entry.methods === null || entry.methods === LIST_B)).toBe(true)

    await resolveGate(gates[0], ok(LIST_B))
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_B)
  })

  it('a store change (its data ready, its branch selected) asks again with the new store and branch', async () => {
    const view = await readyProvider()
    impl = async () => ok(LIST_B)

    await update(view, { store: { id: 'store-b' }, branch: { id: 'x1' }, storeData: storeDataFor('store-b', { branches: ['x1'] }) })
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-b', branchId: 'x1', withCheckoutData: false }])
    expect(view.result.current.key).toBe('store-b:x1')
    expect(view.result.current.methods).toBe(LIST_B)
  })

  it('going back to a key whose list was published asks again (only one list is kept)', async () => {
    const view = await readyProvider()
    impl = async () => ok(LIST_B)
    await update(view, { branch: { id: 'b2' } })
    await settle()
    refreshCheckoutData.mockClear()
    impl = async () => ok(LIST_C)

    await update(view, { branch: { id: 'b1' } })
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: false }])
    expect(view.result.current.methods).toBe(LIST_C)
  })
})

describe('PosPaymentMethodsProvider: A -> B -> A and the answers that are dropped', () => {
  async function aToBToA() {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const gates = gated()
    const view = await renderProvider()
    await settle() // request 1 for A (b1)
    await update(view, { branch: { id: 'b2' } })
    await settle() // request 2 for b2
    await update(view, { branch: { id: 'b1' } })
    await settle() // request 3 for b1 again
    expect(calls().map((c) => c.branchId)).toEqual(['b1', 'b2', 'b1'])
    return { view, gates }
  }

  it('the answers of the old requests arriving first are dropped: only the last one publishes, never the wrong key', async () => {
    const { view, gates } = await aToBToA()

    await resolveGate(gates[0], ok(LIST_B)) // the first request for b1 (older than the third)
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()
    await resolveGate(gates[1], ok(LIST_C)) // for b2: not the current key
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()

    await resolveGate(gates[2], ok(LIST_A))
    expect(view.result.current.key).toBe('store-a:b1')
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
    expect(seen.some((entry) => entry.methods === LIST_B || entry.methods === LIST_C)).toBe(false)
  })

  it('the last request answering first, then the old ones: the last list stays', async () => {
    const { view, gates } = await aToBToA()

    await resolveGate(gates[2], ok(LIST_A))
    await resolveGate(gates[1], ok(LIST_C))
    await resolveGate(gates[0], ok(LIST_B))

    expect(view.result.current.key).toBe('store-a:b1')
    expect(view.result.current.methods).toBe(LIST_A)
    expect(seen.some((entry) => entry.methods === LIST_B || entry.methods === LIST_C)).toBe(false)
  })

  it('the same flow with the store changing (A:b1 -> B:x1 -> A:b1): the other store\'s list is never shown', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const gates = gated()
    const view = await renderProvider()
    await settle()
    await update(view, { store: { id: 'store-b' }, branch: { id: 'x1' }, storeData: storeDataFor('store-b', { branches: ['x1'] }) })
    await settle()
    await update(view, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a') })
    await settle()
    expect(calls().map((c) => `${c.storeId}:${c.branchId}`)).toEqual(['store-a:b1', 'store-b:x1', 'store-a:b1'])

    await resolveGate(gates[1], ok(LIST_B))
    await resolveGate(gates[0], ok(LIST_C))
    expect(view.result.current.methods).toBeNull()
    await resolveGate(gates[2], ok(LIST_A))

    expect(view.result.current.methods).toBe(LIST_A)
    expect(seen.some((entry) => entry.methods === LIST_B || entry.methods === LIST_C)).toBe(false)
  })

  it('inFlightRef is clean after a dropped answer: the key it was for can be asked again', async () => {
    // Not idle, so changing the branch does not start a request that would replace the in-flight record
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: false })
    const gates = gated()
    const view = await renderProvider()
    await ensure(view, 'open') // request 1 for b1, in flight
    await update(view, { branch: { id: 'b2' } }) // no request (not idle): the record of b1 is still there
    expect(calls()).toHaveLength(1)

    await resolveGate(gates[0], ok(LIST_B)) // dropped: the current key is b2
    expect(view.result.current.methods).toBeNull()

    await update(view, { branch: { id: 'b1' }, idle: true })
    await settle()

    // If the dropped answer had left its record, b1 would look "in flight" and nothing would be asked
    expect(calls().map((c) => c.branchId)).toEqual(['b1', 'b1'])
    await resolveGate(gates[1], ok(LIST_A))
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
  })

  it('inFlightRef is clean after a silent answer that publishes nothing (a failed refresh with a `ready` list)', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    const gates = gated()

    await ensure(view, 'open')
    expect(calls()).toHaveLength(1)
    await resolveGate(gates[0], rejected) // Q16: nothing is published
    expect(view.result.current.status).toBe('ready')

    await ensure(view, 'open') // still stale: it must be able to ask again (the record was cleaned)
    expect(calls()).toHaveLength(2)
    await resolveGate(gates[1], ok(LIST_B))
    expect(view.result.current.methods).toBe(LIST_B)
  })

  it('`loading` with no request on its way recovers: the key went away mid-request and came back', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const gates = gated()
    const view = await renderProvider()
    await settle()
    expect(calls()).toHaveLength(1)
    expect(view.result.current.status).toBe('loading')

    await update(view, { storeData: null }) // the key goes away: the request in flight is forgotten
    await settle()
    await update(view, { storeData: storeDataFor('store-a') })
    await settle()

    expect(calls()).toHaveLength(2)
    await resolveGate(gates[0], ok(LIST_B)) // the forgotten one: dropped
    expect(view.result.current.methods).toBeNull()
    await resolveGate(gates[1], ok(LIST_A))
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
  })

  it('opening the checkout also recovers a stuck `loading` (no request on its way)', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: false })
    const gates = gated()
    const view = await renderProvider()
    await ensure(view, 'open') // request 1
    await update(view, { storeData: null }) // forgotten (key null)
    await update(view, { storeData: storeDataFor('store-a') }) // not idle: nothing asks
    expect(calls()).toHaveLength(1)

    await ensure(view, 'open')

    expect(calls()).toHaveLength(2)
    await resolveGate(gates[1], ok(LIST_A))
    expect(view.result.current.status).toBe('ready')
  })
})

describe('PosPaymentMethodsProvider: Q16 (a silent failure does not degrade, a blocking one does)', () => {
  it.each([
    ['rejects (no network)', rejected],
    ['answers with an error', failedResponse],
  ])('a silent refresh that %s keeps the `ready` list and its age', async (_name, failure) => {
    const view = await readyProvider()
    const before = view.result.current
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 5)
    impl = async () => failure

    await ensure(view, 'open')
    await settle()

    expect(calls()).toHaveLength(1)
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
    expect(view.result.current.loadedAt).toBe(before.loadedAt)
  })

  it('a silent refresh that fails while `ready` is retried on the next opening (the age was not renewed)', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 5)
    impl = async () => rejected
    await ensure(view, 'open')
    await settle()
    impl = async () => ok(LIST_B)

    await ensure(view, 'open')
    await settle()

    expect(calls()).toHaveLength(2)
    expect(view.result.current.methods).toBe(LIST_B)
    expect(view.result.current.loadedAt).toBe(clock)
  })

  it.each([
    ['rejects', rejected, 'offline'],
    ['answers with an error', failedResponse, 'error'],
  ] as const)('a blocking reload that %s degrades to `%s` with no list', async (_name, failure, expected) => {
    const view = await readyProvider()
    impl = async () => failure

    await reloadNow(view)
    await settle()

    expect(view.result.current.status).toBe(expected)
    expect(view.result.current.methods).toBeNull()
    expect(view.result.current.loadedAt).toBeNull()
  })
})

describe('PosPaymentMethodsProvider: freshness (10 minutes)', () => {
  it('under 10 minutes it asks nothing, and exactly 10 minutes is still fresh', async () => {
    const view = await readyProvider()

    advance(POS_CHECKOUT_DATA_MAX_AGE_MS - 1)
    await ensure(view, 'open')
    await ensure(view, 'intent')
    advance(1) // exactly 10 minutes
    await ensure(view, 'open')
    await ensure(view, 'intent')
    await settle()

    expect(calls()).toHaveLength(0)
  })

  it('over 10 minutes it asks ONCE, silently, with the settings and the number, and the status never goes through `loading`', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    const gates = gated()
    seen = []

    await ensure(view, 'open')
    await ensure(view, 'open') // in flight: not a second one
    await ensure(view, 'intent')
    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: true }])
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A) // the checkout opens with the list it had

    await resolveGate(gates[0], ok(LIST_B))
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_B)
    expect(view.result.current.loadedAt).toBe(clock)
    expect(seen.some((entry) => entry.status === 'loading')).toBe(false)

    // The age restarted: nothing more is asked
    await ensure(view, 'open')
    expect(calls()).toHaveLength(1)
  })

  it('an intent over 10 minutes also asks once (the checkout then opens with nothing left to ask)', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    const gates = gated()

    await ensure(view, 'intent')
    expect(calls()).toHaveLength(1)
    await resolveGate(gates[0], ok(LIST_B))
    await ensure(view, 'open')

    expect(calls()).toHaveLength(1)
  })

  it('`ready` and fresh but the settings are missing: it asks, with the settings and the number', async () => {
    const view = await readyProvider({ storeData: storeDataFor('store-a', { settings: false }) })

    await ensure(view, 'open')
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: true }])
    expect(view.result.current.status).toBe('ready')
  })

  it('`ready` and fresh but the sale number is missing: it asks too', async () => {
    const view = await readyProvider({ storeData: storeDataFor('store-a', { number: false }) })

    await ensure(view, 'open')
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: true }])
  })
})

describe('PosPaymentMethodsProvider: error and offline', () => {
  it.each([
    ['offline', rejected],
    ['error', failedResponse],
  ] as const)('after `%s`, opening retries in silence (never `loading`), keeps the notice meanwhile and recovers to `ready`', async (expected, failure) => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    impl = async () => failure
    const view = await renderProvider()
    await settle()
    expect(view.result.current.status).toBe(expected)
    expect(view.result.current.methods).toBeNull()
    refreshCheckoutData.mockClear()
    const gates = gated()
    seen = []

    await ensure(view, 'open')
    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: true }])
    expect(view.result.current.status).toBe(expected)

    await resolveGate(gates[0], ok(LIST_A))
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
    expect(seen.some((entry) => entry.status === 'loading')).toBe(false)
  })

  it('a silent retry that fails again leaves the same failure state', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    impl = async () => rejected
    const view = await renderProvider()
    await settle()

    await ensure(view, 'open')
    await settle()

    expect(calls()).toHaveLength(2)
    expect(view.result.current.status).toBe('offline')
  })

  it.each([
    ['offline', rejected],
    ['error', failedResponse],
  ] as const)('an intent (pointer / focus) does not retry `%s`, not even a minute later', async (_name, failure) => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    impl = async () => failure
    const view = await renderProvider()
    await settle()
    refreshCheckoutData.mockClear()

    await ensure(view, 'intent')
    advance(POS_CHECKOUT_DATA_INTENT_RETRY_MS * 3)
    await ensure(view, 'intent')
    await settle()

    expect(calls()).toHaveLength(0)
  })
})

describe('PosPaymentMethodsProvider: reload', () => {
  it('asks blocking: `loading` with the previous list and age kept, one request with the settings and the number', async () => {
    const view = await readyProvider()
    const gates = gated()
    const loadedAt = view.result.current.loadedAt

    await reloadNow(view)

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b1', withCheckoutData: true }])
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBe(LIST_A)
    expect(view.result.current.loadedAt).toBe(loadedAt)

    advance(1000)
    await resolveGate(gates[0], ok(LIST_B))
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_B)
    expect(view.result.current.loadedAt).toBe(clock)
  })

  it('two reloads: the last one wins, in either order of arrival', async () => {
    const view = await readyProvider()
    const gates = gated()
    await reloadNow(view)
    // The second one is launched even though the first is in flight (reload always asks)
    await reloadNow(view)
    expect(calls()).toHaveLength(2)

    await resolveGate(gates[1], ok(LIST_B))
    await resolveGate(gates[0], ok(LIST_C))
    expect(view.result.current.methods).toBe(LIST_B)
    cleanup()

    seen = []
    const second = await readyProvider()
    const gates2 = gated()
    await reloadNow(second)
    await reloadNow(second)
    await resolveGate(gates2[0], ok(LIST_C))
    expect(second.result.current.status).toBe('loading')
    await resolveGate(gates2[1], ok(LIST_B))
    expect(second.result.current.methods).toBe(LIST_B)
  })
})

describe('PosPaymentMethodsProvider: cleanup', () => {
  it('a key that goes to null mid-request: the answer is not published (it is not shown when the key comes back)', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: false })
    const gates = gated()
    const view = await renderProvider()
    await ensure(view, 'open')
    await update(view, { storeData: null })

    await resolveGate(gates[0], ok(LIST_A))
    await update(view, { storeData: storeDataFor('store-a') }) // not idle: nothing is asked

    expect(view.result.current.key).toBe('store-a:b1')
    expect(view.result.current.status).toBe('loading')
    expect(view.result.current.methods).toBeNull()
  })

  it('unmounting with a request in flight: the answer publishes nothing and nothing throws', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const gates = gated()
    const view = await renderProvider()
    await settle()
    const rendersBefore = seen.length

    view.unmount()
    await resolveGate(gates[0], ok(LIST_A))

    expect(seen.length).toBe(rendersBefore)
    expect(calls()).toHaveLength(1)
  })

  it('StrictMode (the double mount): the idle preload asks once and ends `ready`', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: false })
    const view = await renderProvider({ strict: true })
    await settle()
    expect(calls()).toHaveLength(0)

    await update(view, { idle: true })
    await settle()

    expect(calls()).toHaveLength(1)
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
  })

  it('StrictMode with the grid already idle at mount: no stuck `loading`, only the last request publishes', async () => {
    Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeDataFor('store-a'), idle: true })
    const lists = [methodsList('CASH', 'CARD'), methodsList('CASH', 'TRANSFER'), methodsList('CASH')]
    let n = 0
    impl = async () => ok(lists[Math.min(n++, lists.length - 1)])
    const view = await renderProvider({ strict: true })
    await settle()

    // The second request (after the simulated unmount) is the only one that publishes
    expect(calls().length).toBeLessThanOrEqual(2)
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(lists[calls().length - 1])
    // And once settled it asks for nothing more
    await ensure(view, 'open')
    expect(calls().length).toBeLessThanOrEqual(2)
  })
})

describe('PosPaymentMethodsProvider: the intent throttle (60 s per key)', () => {
  it('ready and stale: an intent asks; a second one under 60 s does not, even though the first failed', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    impl = async () => rejected

    await ensure(view, 'intent')
    await settle()
    expect(calls()).toHaveLength(1)

    advance(POS_CHECKOUT_DATA_INTENT_RETRY_MS - 1)
    await ensure(view, 'intent')
    await ensure(view, 'intent')
    await settle()

    expect(calls()).toHaveLength(1)
    expect(view.result.current.status).toBe('ready')
  })

  it('at 60 s or more it asks again (exactly 60 s counts)', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    impl = async () => rejected
    await ensure(view, 'intent')
    await settle()
    expect(calls()).toHaveLength(1)

    advance(POS_CHECKOUT_DATA_INTENT_RETRY_MS) // exactly 60 s after the first
    await ensure(view, 'intent')
    await settle()
    expect(calls()).toHaveLength(2)

    advance(POS_CHECKOUT_DATA_INTENT_RETRY_MS + 500)
    await ensure(view, 'intent')
    await settle()
    expect(calls()).toHaveLength(3)
  })

  it('ready with the settings missing and the network down: repeated intents make a single request', async () => {
    const view = await readyProvider({ storeData: storeDataFor('store-a', { settings: false }) })
    impl = async () => rejected

    for (let i = 0; i < 6; i++) {
      advance(5 * 1000)
      await ensure(view, 'intent')
      await settle()
    }

    expect(calls()).toHaveLength(1)
    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(LIST_A)
  })

  it('opening always asks: also under 60 s after an intent', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    impl = async () => rejected
    await ensure(view, 'intent')
    await settle()
    expect(calls()).toHaveLength(1)

    advance(5 * 1000)
    await ensure(view, 'open')
    await settle()

    expect(calls()).toHaveLength(2)
  })

  it('opening and then an intent under 60 s: the intent does not ask', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    impl = async () => rejected
    await ensure(view, 'open')
    await settle()
    expect(calls()).toHaveLength(1)

    advance(10 * 1000)
    await ensure(view, 'intent')
    await settle()

    expect(calls()).toHaveLength(1)
  })

  it('with another key an intent asks even if under 60 s passed since the previous key\'s attempt', async () => {
    // The settings are missing for both stores, so each `ready` list keeps wanting a silent refresh
    const view = await readyProvider({ storeData: storeDataFor('store-a', { settings: false }) })
    impl = async () => rejected
    await ensure(view, 'intent')
    await settle()
    expect(calls()).toHaveLength(1) // store A's attempt, at T

    advance(10 * 1000)
    impl = async () => ok(LIST_B)
    await update(view, { branch: { id: 'b2' } }) // the key changes: asked at once (a different request)
    await settle()
    expect(view.result.current.key).toBe('store-a:b2')
    expect(view.result.current.status).toBe('ready')
    refreshCheckoutData.mockClear()
    impl = async () => rejected

    advance(10 * 1000) // 20 s after the attempt of the other key
    await ensure(view, 'intent')
    await settle()

    expect(calls()).toEqual([{ storeId: 'store-a', branchId: 'b2', withCheckoutData: true }])
  })

  it('with a request in flight an intent launches no other (also past the 60 s)', async () => {
    const view = await readyProvider()
    advance(POS_CHECKOUT_DATA_MAX_AGE_MS + 1)
    const gates = gated()
    await ensure(view, 'open')
    expect(calls()).toHaveLength(1)

    advance(POS_CHECKOUT_DATA_INTENT_RETRY_MS * 2)
    await ensure(view, 'intent')
    await ensure(view, 'open')

    expect(calls()).toHaveLength(1)
    await resolveGate(gates[0], ok(LIST_B))
    expect(calls()).toHaveLength(1)
  })
})
