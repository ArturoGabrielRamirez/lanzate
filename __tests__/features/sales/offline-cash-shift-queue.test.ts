/**
 * Offline cash shift queue (cash registers stage 19, spec §4.16)
 *
 * The shift operations made without connection live in the SAME IndexedDB
 * store as the queued sales, told apart by `kind: 'cash-shift-operation'`:
 * - `listPendingOrders` / `getQueueStats` never see them (a POS without cash
 *   registers, and the sales code, behave as before);
 * - `listPendingCashShiftOperations` sees only them, and
 *   `updatePendingCashShiftOperation` never touches a sale;
 * - `queueOfflineCashShiftOperation` stores an opening under its
 *   `clientReferenceId`, with the cashier and the device time, and wakes the sync;
 * - `hasQueuedItemsOfCashShift`, `listQueuedCashShiftCloseKeys` and
 *   `getQueuedCashShiftCloseState` read the queue per cashier and store; a
 *   close that found its shift closed by someone else hides nothing.
 * - The device copy of the POS shift (`pos-cash-shift-device-storage`, decision
 *   1 of Horacio): per user and store, dates revived, removed on demand; the
 *   register list per store and branch.
 *
 * The data modules are the real code, over a minimal in-memory IndexedDB
 * (happy-dom has none). Only the queue owner (Supabase session) is mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import type {
  GetMyCashShiftResult,
  OfflineCashShiftOperation,
  OpenableCashRegisterRow,
} from '@/features/cash-registers/types/cash-registers.types'
import { CASH_SHIFT_CLOSE_SUPERSEDED_ERROR, OFFLINE_QUEUE_CHANGED_EVENT } from '@/features/sales/constants/offline-queue'
import type { PendingCashShiftOperation, PendingOrder } from '@/features/sales/types/offline-queue.types'

let ownerId: string | null = 'user-1'
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => ownerId }))

// --- A minimal IndexedDB: one database, object stores keyed by `id` ---

const objectStores = new Map<string, Map<string, unknown>>()

interface FakeRequest<T> {
  result: T
  error: unknown
  onsuccess: (() => void) | null
  onerror: (() => void) | null
  onupgradeneeded?: (() => void) | null
}

function request<T>(result: T): FakeRequest<T> {
  const req: FakeRequest<T> = { result, error: null, onsuccess: null, onerror: null }
  setTimeout(() => req.onsuccess?.(), 0)
  return req
}

function fakeStore(name: string) {
  const rows = objectStores.get(name)!
  return {
    put: (value: { id: string }) => {
      rows.set(value.id, structuredClone(value))
      return request(value.id)
    },
    get: (id: string) => request(rows.has(id) ? structuredClone(rows.get(id)) : undefined),
    getAll: () => request(Array.from(rows.values()).map((row) => structuredClone(row))),
    delete: (id: string) => {
      rows.delete(id)
      return request(undefined)
    },
  }
}

const fakeDb = {
  objectStoreNames: { contains: (name: string) => objectStores.has(name) },
  createObjectStore: (name: string) => {
    objectStores.set(name, new Map())
  },
  transaction: (name: string) => {
    const tx: { objectStore: () => ReturnType<typeof fakeStore>; onerror: unknown; onabort: unknown } & Record<string, unknown> = {
      objectStore: () => fakeStore(name),
      onerror: null,
      onabort: null,
    }
    // Completes as soon as the caller listens for it (the data modules wait for their own requests first)
    Object.defineProperty(tx, 'oncomplete', {
      set(handler: () => void) {
        setTimeout(handler, 0)
      },
    })
    return tx
  },
  close: () => {},
}

Object.assign(globalThis, {
  indexedDB: {
    open: () => {
      const req: FakeRequest<typeof fakeDb> = { result: fakeDb, error: null, onsuccess: null, onerror: null, onupgradeneeded: null }
      setTimeout(() => {
        if (objectStores.size === 0) req.onupgradeneeded?.()
        req.onsuccess?.()
      }, 0)
      return req
    },
  },
})

const {
  deletePendingCashShiftOperation,
  enqueuePendingCashShiftOperation,
  listPendingCashShiftOperations,
  updatePendingCashShiftOperation,
} = await import('@/features/sales/data/pending-cash-shift-operations.data')
const { enqueuePendingOrder, getQueueStats, listPendingOrders } = await import('@/features/sales/data/pending-orders-queue.data')
const {
  getQueuedCashShiftCloseState,
  hasQueuedItemsOfCashShift,
  listQueuedCashShiftCloseKeys,
  queueOfflineCashShiftOperation,
} = await import('@/features/cash-registers/utils/queue-offline-cash-shift-operation')
const {
  readCachedOpenableRegisters,
  readPosCashShiftDeviceRecord,
  removePosCashShiftDeviceRecord,
  writeCachedOpenableRegisters,
  writePosCashShiftDeviceRecord,
} = await import('@/features/cash-registers/utils/pos-cash-shift-device-storage')

const REF = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'

function sale(id: string, shift: { cashShiftId?: string | null; cashShiftClientReferenceId?: string | null } = {}): PendingOrder {
  return {
    id,
    userId: 'user-1',
    storeId: 'store-1',
    orderData: { storeId: 'store-1', branchId: 'b1', items: [], ...shift } as PendingOrder['orderData'],
    metadata: { timestamp: '2026-11-15T10:00:00Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
  }
}

function closeOperation(shift: { shiftId?: string | null; clientReferenceId?: string | null }): OfflineCashShiftOperation {
  return {
    kind: 'close',
    storeId: 'store-1',
    shift: { shiftId: shift.shiftId ?? null, clientReferenceId: shift.clientReferenceId ?? null },
    countedCash: 1000,
    withdrawal: 200,
    occurredAt: '2026-11-15T11:00:00Z',
  }
}

function queued(
  id: string,
  operation: OfflineCashShiftOperation,
  overrides: Partial<Omit<PendingCashShiftOperation, 'metadata'>> & { meta?: Partial<PendingCashShiftOperation['metadata']> } = {},
): PendingCashShiftOperation {
  const { meta, ...rest } = overrides
  return {
    kind: 'cash-shift-operation',
    id,
    operation,
    userId: 'user-1',
    storeId: 'store-1',
    metadata: {
      timestamp: operation.occurredAt,
      retryCount: 0,
      status: 'pending',
      error: null,
      lastAttemptAt: null,
      nextRetryAt: null,
      ...meta,
    },
    ...rest,
  }
}

beforeEach(() => {
  objectStores.clear()
  ownerId = 'user-1'
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('one IndexedDB store, two kinds of records', () => {
  it('listPendingOrders and getQueueStats leave the shift operations out', async () => {
    await enqueuePendingOrder(sale('sale-1'))
    await enqueuePendingCashShiftOperation(queued('op-1', closeOperation({ shiftId: 's1' })))

    const orders = await listPendingOrders()
    expect(orders.map((o) => o.id)).toEqual(['sale-1'])
    expect((await getQueueStats()).total).toBe(1)

    const operations = await listPendingCashShiftOperations()
    expect(operations.map((o) => o.id)).toEqual(['op-1'])
  })

  it('updatePendingCashShiftOperation never touches a sale with that id; delete removes only the operation', async () => {
    await enqueuePendingOrder(sale('same-id'))
    await updatePendingCashShiftOperation('same-id', { userId: 'someone-else' })
    expect((await listPendingOrders())[0].userId).toBe('user-1')

    await enqueuePendingCashShiftOperation(queued('op-1', closeOperation({ shiftId: 's1' })))
    await updatePendingCashShiftOperation('op-1', { metadata: { ...queued('x', closeOperation({})).metadata, status: 'requires_review' } })
    expect((await listPendingCashShiftOperations())[0].metadata.status).toBe('requires_review')

    await deletePendingCashShiftOperation('op-1')
    expect(await listPendingCashShiftOperations()).toEqual([])
    expect((await listPendingOrders()).map((o) => o.id)).toEqual(['same-id'])
  })
})

describe('queueOfflineCashShiftOperation', () => {
  it('stores an opening under its clientReferenceId, with the cashier, the store and the device time, and wakes the sync', async () => {
    let woke = 0
    const onChange = () => { woke += 1 }
    window.addEventListener(OFFLINE_QUEUE_CHANGED_EVENT, onChange)

    const ok = await queueOfflineCashShiftOperation({
      kind: 'open',
      storeId: 'store-1',
      branchId: 'b1',
      registerId: 'r1',
      registerName: 'Caja 1',
      branchName: 'Centro',
      countedCash: 500,
      clientReferenceId: REF,
      occurredAt: '2026-11-15T09:00:00.000Z',
    })
    window.removeEventListener(OFFLINE_QUEUE_CHANGED_EVENT, onChange)

    expect(ok).toBe(true)
    expect(woke).toBe(1)
    const [stored] = await listPendingCashShiftOperations()
    expect(stored).toMatchObject({
      kind: 'cash-shift-operation',
      id: REF,
      userId: 'user-1',
      storeId: 'store-1',
      metadata: { timestamp: '2026-11-15T09:00:00.000Z', status: 'pending', retryCount: 0 },
    })
    // A sale-only reader still sees nothing
    expect(await listPendingOrders()).toEqual([])
  })

  it('a close or a movement gets its own id', async () => {
    await queueOfflineCashShiftOperation(closeOperation({ shiftId: 's1' }))
    const [stored] = await listPendingCashShiftOperations()
    expect(stored.id).not.toBe('s1')
    expect(stored.id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('without a session it answers false and stores nothing (the dialog stays open, never a false "saved")', async () => {
    ownerId = null
    expect(await queueOfflineCashShiftOperation(closeOperation({ shiftId: 's1' }))).toBe(false)
    expect(await listPendingCashShiftOperations()).toEqual([])
  })
})

describe('hasQueuedItemsOfCashShift (review 1, finding 1: an online close waits for them)', () => {
  it('true with a queued sale or operation of that server shift; false otherwise', async () => {
    expect(await hasQueuedItemsOfCashShift('s1')).toBe(false)

    await enqueuePendingOrder(sale('sale-other', { cashShiftId: 's2' }))
    await enqueuePendingOrder(sale('sale-ref', { cashShiftClientReferenceId: REF }))
    expect(await hasQueuedItemsOfCashShift('s1')).toBe(false)

    await enqueuePendingOrder(sale('sale-1', { cashShiftId: 's1' }))
    expect(await hasQueuedItemsOfCashShift('s1')).toBe(true)
  })

  it('a queued movement of the shift counts too; an empty id never does', async () => {
    await enqueuePendingCashShiftOperation(
      queued('mov', { kind: 'movement', storeId: 'store-1', shift: { shiftId: 's1', clientReferenceId: null }, type: 'EXPENSE', category: 'OTHER_EXPENSE', amount: 10, reason: 'x', occurredAt: '2026-11-15T10:00:00Z' }),
    )
    expect(await hasQueuedItemsOfCashShift('s1')).toBe(true)
    expect(await hasQueuedItemsOfCashShift('')).toBe(false)
  })
})

describe('listQueuedCashShiftCloseKeys and getQueuedCashShiftCloseState (per cashier and store)', () => {
  it('nothing queued: no keys, "none"', async () => {
    expect(await listQueuedCashShiftCloseKeys('user-1', 'store-1')).toEqual(new Set())
    expect(await getQueuedCashShiftCloseState('user-1', 'store-1')).toBe('none')
  })

  it('a pending close of a server shift and one of an offline shift: both keys, "pending"', async () => {
    await enqueuePendingCashShiftOperation(queued('c1', closeOperation({ shiftId: 's1' })))
    await enqueuePendingCashShiftOperation(queued('c2', closeOperation({ clientReferenceId: REF })))

    expect(await listQueuedCashShiftCloseKeys('user-1', 'store-1')).toEqual(new Set(['id:s1', `ref:${REF}`]))
    expect(await getQueuedCashShiftCloseState('user-1', 'store-1')).toBe('pending')
  })

  it('a close in review wins: "review"', async () => {
    await enqueuePendingCashShiftOperation(queued('c1', closeOperation({ shiftId: 's1' })))
    await enqueuePendingCashShiftOperation(queued('c2', closeOperation({ shiftId: 's0' }), { meta: { status: 'requires_review', error: 'errors.x' } }))

    expect(await getQueuedCashShiftCloseState('user-1', 'store-1')).toBe('review')
  })

  it('closes of another cashier or another store, and movements or openings, do not count', async () => {
    await enqueuePendingCashShiftOperation(queued('c-other-user', closeOperation({ shiftId: 's1' }), { userId: 'user-2' }))
    await enqueuePendingCashShiftOperation(queued('c-other-store', closeOperation({ shiftId: 's1' }), { storeId: 'store-2' }))
    await enqueuePendingCashShiftOperation(
      queued(REF, { kind: 'open', storeId: 'store-1', branchId: 'b1', registerId: 'r1', registerName: 'Caja', branchName: 'Centro', countedCash: 0, clientReferenceId: REF, occurredAt: '2026-11-15T09:00:00Z' }),
    )

    expect(await listQueuedCashShiftCloseKeys('user-1', 'store-1')).toEqual(new Set())
    expect(await getQueuedCashShiftCloseState('user-1', 'store-1')).toBe('none')
  })

  it('a close superseded by someone else\'s close (closedElsewhere, in review) hides nothing and does not block the opening', async () => {
    await enqueuePendingCashShiftOperation(
      queued('c1', closeOperation({ shiftId: 's1' }), { meta: { status: 'requires_review', error: CASH_SHIFT_CLOSE_SUPERSEDED_ERROR } }),
    )

    expect(await listQueuedCashShiftCloseKeys('user-1', 'store-1')).toEqual(new Set())
    expect(await getQueuedCashShiftCloseState('user-1', 'store-1')).toBe('none')
  })
})

describe('POS shift kept on the device (decision 1 of Horacio)', () => {
  const data: GetMyCashShiftResult = {
    settings: { mode: 'REQUIRED', blindClose: true, closeTolerance: 0 },
    shift: {
      shiftId: 'shift-1',
      register: { id: 'r1', name: 'Caja 1' },
      branch: { id: 'b1', name: 'Centro' },
      openedAt: new Date('2026-11-15T09:00:00Z'),
      salesCount: 2,
      movements: [
        {
          id: 'm1',
          type: 'INCOME',
          category: 'OTHER_INCOME',
          amount: 10,
          reason: 'x',
          supplierName: null,
          createdAt: new Date('2026-11-15T09:30:00Z'),
          createdByName: 'Ana',
          voidedAt: null,
          voidReason: null,
          recordedAfterReveal: false,
        },
      ] as unknown as NonNullable<GetMyCashShiftResult['shift']>['movements'],
      pendingSupplierPayments: [],
    },
    canOperate: true,
    isSupervisor: false,
    isOwner: false,
  }

  it('per user and store: what was written is read back, with its dates as Date', () => {
    writePosCashShiftDeviceRecord('user-1', 'store-1', data)

    const record = readPosCashShiftDeviceRecord('user-1', 'store-1')
    expect(record?.data.shift?.shiftId).toBe('shift-1')
    expect(record?.data.shift?.openedAt).toBeInstanceOf(Date)
    expect(record?.data.shift?.openedAt.toISOString()).toBe('2026-11-15T09:00:00.000Z')
    expect(record?.data.shift?.movements[0].createdAt).toBeInstanceOf(Date)
    expect(typeof record?.savedAt).toBe('string')

    expect(readPosCashShiftDeviceRecord('user-2', 'store-1')).toBeNull()
    expect(readPosCashShiftDeviceRecord('user-1', 'store-2')).toBeNull()
  })

  it('removed on demand; without a user nothing is written or read', () => {
    writePosCashShiftDeviceRecord('user-1', 'store-1', data)
    removePosCashShiftDeviceRecord('user-1', 'store-1')
    expect(readPosCashShiftDeviceRecord('user-1', 'store-1')).toBeNull()

    writePosCashShiftDeviceRecord(null, 'store-1', data)
    expect(window.localStorage.length).toBe(0)
    expect(readPosCashShiftDeviceRecord(null, 'store-1')).toBeNull()
  })

  it('a broken copy reads as none', () => {
    window.localStorage.setItem('pos:cashShift:user-1:store-1', '{not json')
    expect(readPosCashShiftDeviceRecord('user-1', 'store-1')).toBeNull()
    window.localStorage.setItem('pos:cashShift:user-1:store-1', JSON.stringify({ savedAt: 'x', data: {} }))
    expect(readPosCashShiftDeviceRecord('user-1', 'store-1')).toBeNull()
  })

  it('the register list of the open dialog, per store and branch', () => {
    const registers: OpenableCashRegisterRow[] = [{ id: 'r1', name: 'Caja 1', lastClosedCash: 300, status: 'FREE' }]
    writeCachedOpenableRegisters('store-1', 'b1', registers)

    expect(readCachedOpenableRegisters('store-1', 'b1')).toEqual(registers)
    expect(readCachedOpenableRegisters('store-1', 'b2')).toBeNull()
  })
})
