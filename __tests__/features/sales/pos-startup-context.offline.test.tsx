/**
 * PosStartupProvider with no connection (offline stage 4, spec 4.6)
 *
 * The REAL provider and the REAL snapshot services over an in-memory storage; only the two server actions, the session
 * read and the cash-shift action are replaced.
 *
 * - the startup: no response + a saved copy of the same person -> `ready` from the copy (`source: 'snapshot'`, `savedAt`);
 *   no response without a copy (or another person's) -> `empty`; a response WITH an error -> `error`, as before, even
 *   when there is a copy (a refusal never falls back);
 * - a good answer is saved "on the way"; if the offline epoch changed while the action was in flight nothing is written;
 * - store change and `refreshCheckoutData` follow the same rule;
 * - the network comes back (`online`, or the retry button -> `reloadStartup`): the table of cases of the reconnection,
 *   `requestRef` only rises when the answer is applied, no store is left in `loading`, `reloadStartup` answers a boolean;
 * - the strip's date (`savedAt`) is the oldest saved part in use, and the payment methods provider decides when the
 *   methods count as saved (`setMethodsSavedAt`).
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import {
  deferred,
  errorResponse,
  makeBranch,
  makeStartup,
  makeStore,
  makeStoreData,
  okResponse,
} from '@/__tests__/helpers/pos-startup-fixtures'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

import type { ReactNode } from 'react'

const STORE_A = makeStore('store-a', 'Tienda A')
const STORE_B = makeStore('store-b', 'Tienda B')
const STORE_C = makeStore('store-c', 'Tienda C')
const METHODS = [{ method: 'CASH', enabled: true }] as unknown as BranchPaymentMethodRow[]

let ownerIdValue: string | null = 'user-1'
let memory: MemoryOfflineStorage
let startupImpl: (input: { rememberedStoreId: string | null; localShiftReference: string | null }) => Promise<ServerResponse<PosStartup>>
const getPosStartupAction = mock((input: { rememberedStoreId: string | null; localShiftReference: string | null }) => startupImpl(input))
type StoreDataInput = { storeId: string; localShiftReference?: string | null; sections?: string[]; branchId?: string }
let storeDataImpl: (input: StoreDataInput) => Promise<ServerResponse<PosStoreData>>
const getPosStoreDataAction = mock((input: StoreDataInput) => storeDataImpl(input))

// `indexedDbOfflineStorage` is what the snapshot services use by default: a stable proxy to the storage of the test
const realStorageModule = await import('@/features/offline/data/offline-storage.data')
const storageProxy = new Proxy({}, { get: (_target, key) => (memory as unknown as Record<string | symbol, unknown>)[key] })
mock.module('@/features/offline/data/offline-storage.data', () => ({ ...realStorageModule, indexedDbOfflineStorage: storageProxy }))
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }))
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({
  getMyCashShiftAction: async () => errorResponse(),
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => ownerIdValue }))

const lifecycle = await import('@/features/offline/utils/offline-lifecycle')
const writes = await import('@/features/offline/services/write-pos-snapshots')

async function renderProvider() {
  const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
  const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
  const { usePosStartup } = await import('@/features/sales/hooks/use-pos-startup')
  const { useSelectedStore } = await import('@/features/sales/hooks/use-selected-store')

  const wrapper = ({ children }: { children: ReactNode }) => (
    <SelectedStoreProvider>
      <PosStartupProvider>{children}</PosStartupProvider>
    </SelectedStoreProvider>
  )
  return renderHook(() => ({ startup: usePosStartup(), store: useSelectedStore() }), { wrapper })
}
type View = Awaited<ReturnType<typeof renderProvider>>

const noResponse = async (): Promise<never> => {
  throw new Error('Failed to fetch')
}

/** Saves what a previous good session would have left on the device. */
async function seedSaved(options: { stores?: Array<typeof STORE_A>; storeIds?: string[]; ownerId?: string; nextSaleNumber?: number } = {}) {
  const { stores = [STORE_A, STORE_B], storeIds = [STORE_A.id], ownerId = 'user-1', nextSaleNumber = 7 } = options
  const context = { ownerId, epoch: lifecycle.captureOfflineEpoch(), storage: memory }
  await writes.savePosStartupSnapshot(context, { stores, storeId: null, data: null })
  for (const id of storeIds) {
    await writes.savePosStoreDataSnapshot(context, id, makeStoreData(id, { nextSaleNumber }))
  }
}

function savedKeys(): string[] {
  return memory.snapshot('kv').map((record) => (record as { key: string }).key).sort()
}

function chooseStore(view: View, store: typeof STORE_A) {
  act(() => {
    view.result.current.store.setSelectedStore(store)
  })
}

function fireOnline() {
  act(() => {
    window.dispatchEvent(new Event('online'))
  })
}

/** The page opens with no response and a saved copy: the screen is `ready` on the saved store A. */
async function openOffline(seed: Parameters<typeof seedSaved>[0] = { storeIds: [STORE_A.id, STORE_B.id] }) {
  await seedSaved(seed)
  startupImpl = noResponse
  const view = await renderProvider()
  await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
  return view
}

beforeEach(() => {
  memory = createMemoryOfflineStorage()
  ownerIdValue = 'user-1'
  window.localStorage.clear()
  getPosStartupAction.mockClear()
  getPosStoreDataAction.mockClear()
  startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_A.id))
  storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId))
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('startup with no response', () => {
  it('rejects + a saved copy of the same person: ready from the copy, marked as saved, no store request', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id], nextSaleNumber: 31 })
    const { startup, store } = view.result.current

    expect(startup.stores.map((s) => s.id)).toEqual(['store-a', 'store-b'])
    expect(startup.ownerId).toBe('user-1')
    expect(startup.storeData?.storeId).toBe('store-a')
    expect(startup.storeData?.status).toBe('ready')
    expect(startup.storeData?.source).toBe('snapshot')
    expect(Number.isNaN(Date.parse(startup.storeData?.savedAt ?? ''))).toBe(false)
    expect(startup.storeData?.branches.map((b) => b.id)).toEqual(['main', 'north'])
    expect(startup.storeData?.branchesStatus).toBe('ready')
    expect(startup.storeData?.nextSaleNumber).toBe(31)
    expect(startup.storeData?.shiftSeed).toEqual({ result: null, askedReference: null })
    expect(startup.savedAt).not.toBeNull()
    expect(store.selectedStore?.id).toBe('store-a')
    expect(store.isLoadingStore).toBe(false)
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('uses the remembered store when it has saved data', async () => {
    window.localStorage.setItem('pos:lastStore:user-1', STORE_B.id)
    const view = await openOffline({ storeIds: [STORE_A.id, STORE_B.id] })

    expect(view.result.current.store.selectedStore?.id).toBe('store-b')
    expect(view.result.current.startup.storeData?.source).toBe('snapshot')
  })

  it('savedAt is the OLDEST of the saved parts (the list of stores, the store data)', async () => {
    await seedSaved({ storeIds: [STORE_A.id] })
    const kv = memory.snapshot('kv') as Array<{ key: string; savedAt: string }>
    const stores = kv.find((r) => r.key === 'pos:stores')
    const data = kv.find((r) => r.key === 'pos:storeData:store-a')
    stores!.savedAt = '2026-12-01T10:00:00.000Z'
    data!.savedAt = '2026-12-04T10:00:00.000Z'
    await memory.putRecords('kv', [stores!, data!])
    startupImpl = noResponse

    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(view.result.current.startup.savedAt).toBe('2026-12-01T10:00:00.000Z')
    expect(view.result.current.startup.storeData?.savedAt).toBe('2026-12-04T10:00:00.000Z')
  })

  it('rejects without anything saved: "empty", no store chosen, loading finished', async () => {
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))

    expect(view.result.current.startup.stores).toEqual([])
    expect(view.result.current.startup.storeData).toBeNull()
    expect(view.result.current.startup.savedAt).toBeNull()
    expect(view.result.current.store.selectedStore).toBeNull()
    expect(view.result.current.store.isLoadingStore).toBe(false)
  })

  it('rejects with a copy that belongs to ANOTHER person: "empty"', async () => {
    await seedSaved({ ownerId: 'user-2' })
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))

    expect(view.result.current.startup.storeData).toBeNull()
    expect(view.result.current.store.selectedStore).toBeNull()
  })

  it('rejects with a copy but no session (no owner): "empty"', async () => {
    await seedSaved()
    ownerIdValue = null
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))
  })

  it('rejects with a saved list of stores but no store data at all: "empty"', async () => {
    await seedSaved({ storeIds: [] })
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))
  })

  it('answers WITH an error: "error" as always, even when a good copy is saved (a refusal never falls back)', async () => {
    await seedSaved()
    startupImpl = async () => errorResponse()
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('error'))

    expect(view.result.current.startup.stores).toEqual([])
    expect(view.result.current.startup.storeData).toBeNull()
    expect(view.result.current.startup.savedAt).toBeNull()
    expect(view.result.current.store.selectedStore).toBeNull()
  })
})

describe('startup with a good answer: the "on the way" write', () => {
  it("saves the stores and the chosen store data, and the screen is the server's (no saved date)", async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    await waitFor(() => expect(savedKeys()).toEqual(['pos:storeData:store-a', 'pos:stores']))

    expect(view.result.current.startup.savedAt).toBeNull()
    expect(view.result.current.startup.storeData?.source).toBeUndefined()
    const stores = await memory.getRecord<{ ownerId: string; value: unknown[] }>('kv', 'pos:stores')
    expect(stores?.ownerId).toBe('user-1')
    expect(stores?.value).toHaveLength(3)
  })

  it('an epoch that changed while the action was in flight (a sign-out) writes NOTHING', async () => {
    startupImpl = async () => {
      lifecycle.markOfflineClosing()
      lifecycle.markOfflineClosed()
      return okResponse(makeStartup([STORE_A], STORE_A.id))
    }
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    await new Promise((resolve) => setTimeout(resolve, 20))

    // The screen still shows the answer; the device saves nothing
    expect(view.result.current.startup.storeData?.status).toBe('ready')
    expect(memory.writes).toBe(0)
    expect(savedKeys()).toEqual([])
  })

  it('without an owner (no session) it saves nothing', async () => {
    ownerIdValue = null
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(memory.writes).toBe(0)
  })

  it('a startup with `dataError` saves the stores but no store data', async () => {
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { dataError: true }))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    await waitFor(() => expect(savedKeys()).toEqual(['pos:stores']))

    expect(view.result.current.startup.storeData?.status).toBe('error')
  })
})

describe('store change', () => {
  it('no response + a saved copy of that store: its saved data, marked as saved; the list of stores is kept', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id, STORE_B.id], nextSaleNumber: 40 })
    storeDataImpl = noResponse

    chooseStore(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    expect(view.result.current.startup.storeData?.source).toBe('snapshot')
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(40)
    expect(view.result.current.startup.stores).toHaveLength(2)
  })

  it("no response and nothing saved for that store: \"error\" (never the previous store's data)", async () => {
    const view = await openOffline({ storeIds: [STORE_A.id] })
    storeDataImpl = noResponse

    chooseStore(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('error'))

    expect(view.result.current.startup.storeData?.storeId).toBe('store-b')
    expect(view.result.current.startup.storeData?.branches).toEqual([])
  })

  it('answered with an error: "error", even with a saved copy of that store', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id, STORE_B.id] })
    storeDataImpl = async () => errorResponse()

    chooseStore(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('error'))

    expect(view.result.current.startup.storeData?.source).toBeUndefined()
  })

  it('a good answer is saved for that store', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    chooseStore(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    await waitFor(() => expect(savedKeys()).toContain('pos:storeData:store-b'))
  })

  it('the epoch changed while the answer was in flight: not saved', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    await waitFor(() => expect(savedKeys()).toContain('pos:storeData:store-a'))
    storeDataImpl = async ({ storeId }) => {
      lifecycle.markOfflineClosing()
      lifecycle.markOfflineClosed()
      return okResponse(makeStoreData(storeId))
    }

    chooseStore(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready' }))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(savedKeys()).not.toContain('pos:storeData:store-b')
  })
})

describe('refreshCheckoutData (payment methods)', () => {
  async function readyOnline() {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    await waitFor(() => expect(savedKeys()).toContain('pos:storeData:store-a'))
    return view
  }

  it('a good answer saves the methods of that branch', async () => {
    const view = await readyOnline()
    storeDataImpl = async ({ storeId }) => okResponse({ storeId, paymentMethods: { ok: true, value: METHODS } })

    await act(async () => {
      await view.result.current.startup.refreshCheckoutData({ storeId: 'store-a', branchId: 'main', withCheckoutData: false })
    })

    await waitFor(() => expect(savedKeys()).toContain('pos:methods:store-a:main'))
  })

  it('no response + saved methods of the same person: the saved list as a good outcome with `fromSavedAt`', async () => {
    const view = await readyOnline()
    await writes.savePosMethodsSnapshot({ ownerId: 'user-1', epoch: lifecycle.captureOfflineEpoch(), storage: memory }, 'store-a', 'main', METHODS)
    storeDataImpl = noResponse

    let outcome: unknown
    await act(async () => {
      outcome = await view.result.current.startup.refreshCheckoutData({ storeId: 'store-a', branchId: 'main', withCheckoutData: false })
    })

    expect(outcome).toMatchObject({ status: 'fulfilled', value: { hasError: false, payload: METHODS } })
    expect((outcome as { fromSavedAt?: string }).fromSavedAt).toBeTruthy()
  })

  it('no response and nothing saved: the rejection itself (the provider shows "offline")', async () => {
    const view = await readyOnline()
    storeDataImpl = noResponse

    let outcome: unknown
    await act(async () => {
      outcome = await view.result.current.startup.refreshCheckoutData({ storeId: 'store-a', branchId: 'main', withCheckoutData: false })
    })

    expect(outcome).toMatchObject({ status: 'rejected' })
  })

  it('answered with an error: NEVER the saved list', async () => {
    const view = await readyOnline()
    await writes.savePosMethodsSnapshot({ ownerId: 'user-1', epoch: lifecycle.captureOfflineEpoch(), storage: memory }, 'store-a', 'main', METHODS)
    storeDataImpl = async () => errorResponse()

    let outcome: unknown
    await act(async () => {
      outcome = await view.result.current.startup.refreshCheckoutData({ storeId: 'store-a', branchId: 'main', withCheckoutData: false })
    })

    expect(outcome).toMatchObject({ status: 'fulfilled', value: { hasError: true } })
    expect((outcome as { fromSavedAt?: string }).fromSavedAt).toBeUndefined()
  })

  it('saved methods of ANOTHER person are not used', async () => {
    const view = await readyOnline()
    await writes.savePosMethodsSnapshot({ ownerId: 'user-2', epoch: lifecycle.captureOfflineEpoch(), storage: memory }, 'store-a', 'main', METHODS)
    storeDataImpl = noResponse

    let outcome: unknown
    await act(async () => {
      outcome = await view.result.current.startup.refreshCheckoutData({ storeId: 'store-a', branchId: 'main', withCheckoutData: false })
    })

    expect(outcome).toMatchObject({ status: 'rejected' })
  })
})

describe('setMethodsSavedAt: what the methods provider says it published', () => {
  async function readyOnline() {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    return view
  }

  it("the strip date appears when the saved list is published and goes when the server's list is", async () => {
    const view = await readyOnline()
    expect(view.result.current.startup.savedAt).toBeNull()

    act(() => view.result.current.startup.setMethodsSavedAt?.('store-a', '2026-12-05T09:00:00.000Z'))
    expect(view.result.current.startup.savedAt).toBe('2026-12-05T09:00:00.000Z')

    act(() => view.result.current.startup.setMethodsSavedAt?.('store-a', null))
    expect(view.result.current.startup.savedAt).toBeNull()
  })

  it('a date for a store that is not the current one does not show the strip', async () => {
    const view = await readyOnline()

    act(() => view.result.current.startup.setMethodsSavedAt?.('store-b', '2026-12-05T09:00:00.000Z'))

    expect(view.result.current.startup.savedAt).toBeNull()
  })

  it('a refresh that returns a good server list clears the date of the methods', async () => {
    const view = await readyOnline()
    act(() => view.result.current.startup.setMethodsSavedAt?.('store-a', '2026-12-05T09:00:00.000Z'))
    storeDataImpl = async ({ storeId }) => okResponse({ storeId, paymentMethods: { ok: true, value: METHODS } })

    await act(async () => {
      await view.result.current.startup.refreshCheckoutData({ storeId: 'store-a', branchId: 'main', withCheckoutData: false })
    })

    expect(view.result.current.startup.savedAt).toBeNull()
  })

  it('the oldest of the saved parts wins when the methods are older than the store data', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id] })

    act(() => view.result.current.startup.setMethodsSavedAt?.('store-a', '2000-01-01T00:00:00.000Z'))

    expect(view.result.current.startup.savedAt).toBe('2000-01-01T00:00:00.000Z')
  })
})

describe('reconnection: the network comes back while the screen shows saved data', () => {
  it("current store and the server chose the SAME one: its data becomes the server's, the strip goes, stores renewed", async () => {
    const view = await openOffline({ stores: [STORE_A, STORE_B], storeIds: [STORE_A.id], nextSaleNumber: 7 })
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_A.id, { nextSaleNumber: 50 }))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.storeData?.source).toBeUndefined())

    expect(getPosStartupAction).toHaveBeenLastCalledWith({ rememberedStoreId: 'store-a', localShiftReference: null })
    expect(view.result.current.startup.storeData?.storeId).toBe('store-a')
    expect(view.result.current.startup.storeData?.status).toBe('ready')
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(50)
    expect(view.result.current.startup.stores).toHaveLength(3)
    expect(view.result.current.startup.savedAt).toBeNull()
    expect(view.result.current.store.selectedStore?.id).toBe('store-a')
    // And what the server said is saved again
    await waitFor(async () => {
      const saved = await memory.getRecord<{ value: { nextSaleNumber: number } }>('kv', 'pos:storeData:store-a')
      expect(saved?.value.nextSaleNumber).toBe(50)
    })
  })

  it('current store and the server chose ANOTHER one: the list is renewed, the store on screen stays (still the saved data)', async () => {
    const view = await openOffline({ stores: [STORE_A, STORE_B], storeIds: [STORE_A.id] })
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_C.id))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.stores).toHaveLength(3))

    expect(view.result.current.store.selectedStore?.id).toBe('store-a')
    expect(view.result.current.startup.storeData?.storeId).toBe('store-a')
    expect(view.result.current.startup.storeData?.source).toBe('snapshot')
    expect(view.result.current.startup.storeData?.status).toBe('ready')
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it("current store that is no longer in the list: applied as a first startup (the server's store)", async () => {
    const view = await openOffline({ stores: [STORE_A, STORE_B], storeIds: [STORE_A.id] })
    startupImpl = async () => okResponse(makeStartup([STORE_B, STORE_C], STORE_B.id, { nextSaleNumber: 60 }))

    fireOnline()
    await waitFor(() => expect(view.result.current.store.selectedStore?.id).toBe('store-b'))

    expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready', nextSaleNumber: 60 })
    expect(view.result.current.startup.storeData?.source).toBeUndefined()
    expect(view.result.current.startup.savedAt).toBeNull()
    // The data came with the startup: no extra store request, nothing left in loading
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('current store that is gone and the server answers with NO stores at all: that answer has no data, so it counts as partial and the screen stays (finding: see the report)', async () => {
    const view = await openOffline({ stores: [STORE_A], storeIds: [STORE_A.id] })
    startupImpl = async () => okResponse(makeStartup([], null))

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.startup.stores).toHaveLength(1)
    expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-a', source: 'snapshot' })
  })

  it('a reconnection that gets no response keeps everything on screen', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id] })
    const before = view.result.current.startup.storeData
    getPosStartupAction.mockClear()

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.startup.storeData).toBe(before)
    expect(view.result.current.startup.startup).toBe('ready')
    expect(view.result.current.startup.savedAt).not.toBeNull()
  })

  it('a reconnection answered with an error keeps everything on screen (a refusal does not wipe the copy)', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id] })
    const before = view.result.current.startup.storeData
    startupImpl = async () => errorResponse()

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.startup.storeData).toBe(before)
    expect(view.result.current.startup.startup).toBe('ready')
  })

  it('a PARTIAL answer (`dataError`) with a store on screen keeps what is on screen, stores included', async () => {
    const view = await openOffline({ stores: [STORE_A, STORE_B], storeIds: [STORE_A.id] })
    const before = view.result.current.startup.storeData
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_A.id, { dataError: true }))

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.startup.storeData).toBe(before)
    expect(view.result.current.startup.storeData?.source).toBe('snapshot')
    expect(view.result.current.startup.stores).toHaveLength(2)
  })

  it('with everything from the server the `online` event asks for nothing', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    getPosStartupAction.mockClear()

    fireOnline()
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(getPosStartupAction).not.toHaveBeenCalled()
  })

  it('the event asks ONCE', async () => {
    const view = await openOffline({ storeIds: [STORE_A.id] })
    getPosStartupAction.mockClear()
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.storeData?.source).toBeUndefined())
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
  })

  describe('the connectivity state comes back to online (the `online` event may never arrive)', () => {
    /** The page with a `ConnectivityContext` whose value the test changes, like the ping of `ConnectivityProvider` would. */
    async function renderWithConnectivity(initial: 'online' | 'unreachable') {
      const { ConnectivityContext } = await import('@/features/offline/providers/connectivity-provider')
      const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
      const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
      const { usePosStartup } = await import('@/features/sales/hooks/use-pos-startup')
      const make = (status: 'online' | 'unreachable') => ({
        status,
        isOnline: status === 'online',
        checkNow: async () => status,
        setWatchActive: () => undefined,
      })
      let value = make(initial)
      const wrapper = ({ children }: { children: ReactNode }) => (
        <ConnectivityContext.Provider value={value}>
          <SelectedStoreProvider>
            <PosStartupProvider>{children}</PosStartupProvider>
          </SelectedStoreProvider>
        </ConnectivityContext.Provider>
      )
      const view = renderHook(() => usePosStartup(), { wrapper })
      return {
        view,
        setStatus: (status: 'online' | 'unreachable') => {
          value = make(status)
          act(() => view.rerender())
        },
      }
    }

    it('unreachable -> online with NO `online` event: asks again and the saved copy becomes the live data', async () => {
      await seedSaved({ storeIds: [STORE_A.id] })
      startupImpl = noResponse
      const { view, setStatus } = await renderWithConnectivity('unreachable')
      await waitFor(() => expect(view.result.current.startup).toBe('ready'))
      expect(view.result.current.storeData?.source).toBe('snapshot')
      getPosStartupAction.mockClear()
      startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { nextSaleNumber: 50 }))

      setStatus('online')

      await waitFor(() => expect(view.result.current.storeData?.source).toBeUndefined())
      expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    })

    it('the state change and the `online` event together ask ONCE', async () => {
      await seedSaved({ storeIds: [STORE_A.id] })
      startupImpl = noResponse
      const { view, setStatus } = await renderWithConnectivity('unreachable')
      await waitFor(() => expect(view.result.current.startup).toBe('ready'))
      getPosStartupAction.mockClear()
      startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id))

      setStatus('online')
      fireOnline()
      await waitFor(() => expect(view.result.current.storeData?.source).toBeUndefined())
      await new Promise((resolve) => setTimeout(resolve, 20))

      expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    })

    it('staying online asks for nothing', async () => {
      const { view, setStatus } = await renderWithConnectivity('online')
      await waitFor(() => expect(view.result.current.startup).toBe('ready'))
      getPosStartupAction.mockClear()

      setStatus('online')
      await new Promise((resolve) => setTimeout(resolve, 20))

      expect(getPosStartupAction).not.toHaveBeenCalled()
    })
  })
})

describe('reconnection from "empty"', () => {
  async function openEmpty() {
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))
    return view
  }

  it("with a good answer: the screen becomes ready with the server's store and data", async () => {
    const view = await openEmpty()
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_B.id, { nextSaleNumber: 11 }))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(view.result.current.store.selectedStore?.id).toBe('store-b')
    expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready', nextSaleNumber: 11 })
    expect(view.result.current.startup.stores).toHaveLength(2)
    expect(view.result.current.startup.savedAt).toBeNull()
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('the first reconnection sends no remembered store (there is no current one)', async () => {
    const view = await openEmpty()
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(getPosStartupAction).toHaveBeenLastCalledWith({ rememberedStoreId: null, localShiftReference: null })
  })

  it('a user with no eligible store: ready, no stores, no store chosen (back to "Crear tienda", not stuck in "empty")', async () => {
    const view = await openEmpty()
    startupImpl = async () => okResponse(makeStartup([], null))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(view.result.current.startup.stores).toEqual([])
    expect(view.result.current.startup.storeData).toBeNull()
    expect(view.result.current.store.selectedStore).toBeNull()
    expect(view.result.current.store.isLoadingStore).toBe(false)
  })

  it('a partial answer (`dataError`) is applied as the first startup would: the store, in "error"', async () => {
    const view = await openEmpty()
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { dataError: true }))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-a', status: 'error' })
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('no response again: stays "empty"', async () => {
    const view = await openEmpty()

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.startup.startup).toBe('empty')
  })

  it('an answer with an error stays "empty" too (nothing to apply)', async () => {
    const view = await openEmpty()
    startupImpl = async () => errorResponse()

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.startup.startup).toBe('empty')
  })
})

describe('reloadStartup (the retry button): answers whether the server responded', () => {
  async function openEmpty() {
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))
    return view
  }

  it('is a function that returns a promise of a boolean', async () => {
    const view = await openEmpty()
    let promise: Promise<boolean> | undefined
    await act(async () => {
      promise = view.result.current.startup.reloadStartup?.()
      await promise
    })

    expect(promise).toBeInstanceOf(Promise)
    expect(typeof (await promise)).toBe('boolean')
  })

  it('false when there is no response (nothing changes)', async () => {
    const view = await openEmpty()

    let answered: boolean | undefined
    await act(async () => {
      answered = await view.result.current.startup.reloadStartup?.()
    })

    expect(answered).toBe(false)
    expect(view.result.current.startup.startup).toBe('empty')
  })

  it('false when the server answered with an error', async () => {
    const view = await openEmpty()
    startupImpl = async () => errorResponse()

    let answered: boolean | undefined
    await act(async () => {
      answered = await view.result.current.startup.reloadStartup?.()
    })

    expect(answered).toBe(false)
  })

  it('true when the server answered: the screen is ready', async () => {
    const view = await openEmpty()
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id))

    let answered: boolean | undefined
    await act(async () => {
      answered = await view.result.current.startup.reloadStartup?.()
    })

    expect(answered).toBe(true)
    expect(view.result.current.startup.startup).toBe('ready')
  })

  it('true for a user with no eligible store (the server did answer)', async () => {
    const view = await openEmpty()
    startupImpl = async () => okResponse(makeStartup([], null))

    let answered: boolean | undefined
    await act(async () => {
      answered = await view.result.current.startup.reloadStartup?.()
    })

    expect(answered).toBe(true)
    expect(view.result.current.startup.startup).toBe('ready')
  })

  it('the answer of an earlier failure does not leak into the next call', async () => {
    const view = await openEmpty()
    await act(async () => {
      await view.result.current.startup.reloadStartup?.()
    })
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id))

    let answered: boolean | undefined
    await act(async () => {
      answered = await view.result.current.startup.reloadStartup?.()
    })

    expect(answered).toBe(true)
  })
})

describe('reconnection and a store change in flight: no store is left in "loading"', () => {
  /** Offline on store A (saved), the person picks store B and its request stays in flight. */
  async function withStoreBInFlight() {
    const view = await openOffline({ stores: [STORE_A, STORE_B], storeIds: [STORE_A.id] })
    const gate = deferred<ServerResponse<PosStoreData>>()
    storeDataImpl = () => gate.promise
    chooseStore(view, STORE_B)
    await waitFor(() => expect(getPosStoreDataAction).toHaveBeenCalledTimes(1))
    expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'loading' })
    return { view, gate }
  }

  it('the reconnection fails: the change still lands', async () => {
    const { view, gate } = await withStoreBInFlight()
    startupImpl = noResponse

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    await act(async () => {
      gate.resolve(okResponse(makeStoreData('store-b', { nextSaleNumber: 20 })))
    })

    await waitFor(() => expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready', nextSaleNumber: 20 }))
  })

  it('a partial answer: the change still lands', async () => {
    const { view, gate } = await withStoreBInFlight()
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_B.id, { dataError: true }))

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    await act(async () => {
      gate.resolve(okResponse(makeStoreData('store-b', { nextSaleNumber: 20 })))
    })

    await waitFor(() => expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready', nextSaleNumber: 20 }))
  })

  it('the server chose ANOTHER store: the change still lands (the counter did not rise)', async () => {
    const { view, gate } = await withStoreBInFlight()
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_C.id))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.stores).toHaveLength(3))
    await act(async () => {
      gate.resolve(okResponse(makeStoreData('store-b', { nextSaleNumber: 20 })))
    })

    await waitFor(() => expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready', nextSaleNumber: 20 }))
    expect(view.result.current.store.selectedStore?.id).toBe('store-b')
  })

  it('the server chose the SAME store: its data is applied at once (not "loading") and the old request is dropped', async () => {
    const { view, gate } = await withStoreBInFlight()
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_B.id, { nextSaleNumber: 33 }))

    fireOnline()
    await waitFor(() => expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-b', status: 'ready', nextSaleNumber: 33 }))
    await act(async () => {
      gate.resolve(okResponse(makeStoreData('store-b', { nextSaleNumber: 99 })))
    })
    await new Promise((resolve) => setTimeout(resolve, 20))

    // The late answer of the older request never replaces the reconnection's data
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(33)
    expect(view.result.current.startup.storeData?.status).toBe('ready')
  })

  it('a reconnection answer that arrives AFTER a newer store change is dropped (it does not pull the screen back)', async () => {
    const view = await openOffline({ stores: [STORE_A, STORE_B, STORE_C], storeIds: [STORE_A.id, STORE_C.id] })
    const gate = deferred<ServerResponse<PosStartup>>()
    startupImpl = () => gate.promise

    fireOnline()
    await waitFor(() => expect(getPosStartupAction).toHaveBeenCalledTimes(2))
    storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { nextSaleNumber: 70 }))
    chooseStore(view, STORE_C)
    await waitFor(() => expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-c', status: 'ready', nextSaleNumber: 70 }))

    await act(async () => {
      gate.resolve(okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_A.id, { nextSaleNumber: 5 })))
    })
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(view.result.current.store.selectedStore?.id).toBe('store-c')
    expect(view.result.current.startup.storeData).toMatchObject({ storeId: 'store-c', nextSaleNumber: 70 })
  })
})

describe('the saved branches', () => {
  it('come back with their names and flags', async () => {
    await seedSaved({ storeIds: [STORE_A.id] })
    startupImpl = noResponse
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(view.result.current.startup.storeData?.branches).toEqual([makeBranch('main', 'Centro', true), makeBranch('north', 'Norte')])
  })
})
