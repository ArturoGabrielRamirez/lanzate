/**
 * useOfflineOrderSync with shift operations (cash registers stage 19, spec §4.16)
 *
 * One sync round, end to end through the hook:
 * - an opening made without connection goes up before the sales, movements and
 *   close of its shift; once recorded, the rest carry its server id;
 * - the close goes up after the sales and movements of its shift;
 * - an opening that goes to review holds back the rest of its shift;
 * - an opening waits for an earlier close of the same cashier that did not go up;
 * - a close answered `closedElsewhere` stays in review with its own error
 *   (Horacio's option (b)) and is announced to the POS;
 * - operations of another cashier or store are not sent;
 * - without shift operations the sync action is never called (flag off);
 * - "Quitar" only removes an operation in review, and tells the POS it did not apply.
 *
 * The queue (IndexedDB), the queue owner and both actions are mocked.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import type {
  OfflineCashShiftOperation,
  OfflineCashShiftOperationResult,
} from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import {
  CASH_SHIFT_CLOSE_SUPERSEDED_ERROR,
  POS_CASH_SHIFT_OPERATION_SYNCED_EVENT,
} from '@/features/sales/constants/offline-queue'
import type {
  CashShiftOperationSyncedDetail,
  PendingCashShiftOperation,
  PendingOrder,
} from '@/features/sales/types/offline-queue.types'

const USER_ID = 'user-1'
const STORE_ID = 'store-1'
const REF = '6c5b4a39-2817-4f6e-9d5c-4b3a29180716'

let sales: PendingOrder[] = []
let operations: PendingCashShiftOperation[] = []
/** Every send, in order: `sale:<id>(<cashShiftId>)` or `<kind>:<id>`. */
let log: string[] = []

mock.module('@/features/sales/data/pending-orders-queue.data', () => ({
  enqueuePendingOrder: async () => {},
  listPendingOrders: async () => sales.map((order) => structuredClone(order)),
  updatePendingOrder: async (id: string, patch: Partial<PendingOrder>) => {
    sales = sales.map((order) => (order.id === id ? { ...order, ...patch } : order))
  },
  deletePendingOrder: async (id: string) => {
    sales = sales.filter((order) => order.id !== id)
  },
  getQueueStats: async () => ({ total: sales.length }),
}))

mock.module('@/features/sales/data/pending-cash-shift-operations.data', () => ({
  enqueuePendingCashShiftOperation: async () => {},
  listPendingCashShiftOperations: async () => operations.map((operation) => structuredClone(operation)),
  updatePendingCashShiftOperation: async (id: string, patch: Partial<PendingCashShiftOperation>) => {
    operations = operations.map((operation) => (operation.id === id ? { ...operation, ...patch } : operation))
  },
  deletePendingCashShiftOperation: async (id: string) => {
    operations = operations.filter((operation) => operation.id !== id)
  },
}))

mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

const createPosOrderAction = mock(async (input: { clientReferenceId?: string; cashShiftId?: string | null }) => {
  log.push(`sale:${input.clientReferenceId}(${input.cashShiftId ?? 'none'})`)
  return { hasError: false, message: '', payload: { orderId: `order-${input.clientReferenceId}` } }
})
mock.module('@/features/sales/actions', () => mockBarrelExports('features/sales/actions/index.ts', { createPosOrderAction }))

type SyncAnswer = ServerResponse<OfflineCashShiftOperationResult>
let syncImpl: (operation: OfflineCashShiftOperation) => Promise<SyncAnswer> = async (operation) =>
  ok({ applied: true, shiftId: operation.kind === 'open' ? 'shift-new' : 'shift-new', conflict: false })
const syncOfflineCashShiftOperationAction = mock(async (operation: OfflineCashShiftOperation) => {
  const target = operation.kind === 'open' ? operation.clientReferenceId : operation.shift.shiftId ?? `ref:${operation.shift.clientReferenceId}`
  log.push(`${operation.kind}:${target}`)
  return syncImpl(operation)
})
mock.module('@/features/cash-registers/actions/sync-offline-cash-shift-operation.action', () => ({
  syncOfflineCashShiftOperationAction,
}))

function ok(payload: OfflineCashShiftOperationResult): SyncAnswer {
  return { hasError: false, message: 'success.cashRegisters.offlineOperationSynced', payload }
}

function meta(timestamp: string) {
  return { timestamp, retryCount: 0, status: 'pending' as const, error: null, lastAttemptAt: null, nextRetryAt: null }
}

function sale(id: string, timestamp: string, shift: { cashShiftId?: string | null; cashShiftClientReferenceId?: string | null } = {}): PendingOrder {
  return {
    id,
    orderData: { storeId: STORE_ID, branchId: 'b1', items: [], payments: [], clientReferenceId: id, ...shift } as unknown as PendingOrder['orderData'],
    metadata: meta(timestamp),
    userId: USER_ID,
    storeId: STORE_ID,
  }
}

function op(id: string, operation: OfflineCashShiftOperation, overrides: Partial<PendingCashShiftOperation> = {}): PendingCashShiftOperation {
  return { kind: 'cash-shift-operation', id, operation, userId: USER_ID, storeId: STORE_ID, metadata: meta(operation.occurredAt), ...overrides }
}

const openOf = (clientReferenceId: string, occurredAt: string): OfflineCashShiftOperation => ({
  kind: 'open',
  storeId: STORE_ID,
  branchId: 'b1',
  registerId: 'r1',
  registerName: 'Caja 1',
  branchName: 'Centro',
  countedCash: 0,
  clientReferenceId,
  occurredAt,
})
const closeOf = (shift: { shiftId?: string | null; clientReferenceId?: string | null }, occurredAt: string): OfflineCashShiftOperation => ({
  kind: 'close',
  storeId: STORE_ID,
  shift: { shiftId: shift.shiftId ?? null, clientReferenceId: shift.clientReferenceId ?? null },
  countedCash: 1500,
  withdrawal: 500,
  occurredAt,
})
const movementOf = (shift: { shiftId?: string | null; clientReferenceId?: string | null }, occurredAt: string): OfflineCashShiftOperation => ({
  kind: 'movement',
  storeId: STORE_ID,
  shift: { shiftId: shift.shiftId ?? null, clientReferenceId: shift.clientReferenceId ?? null },
  type: 'EXPENSE',
  category: 'OTHER_EXPENSE',
  amount: 100,
  reason: 'Hielo',
  occurredAt,
})

let announced: CashShiftOperationSyncedDetail[] = []
const onAnnounced = (event: Event) => { announced.push((event as CustomEvent<CashShiftOperationSyncedDetail>).detail) }

Object.defineProperty(window.navigator, 'locks', {
  configurable: true,
  value: { request: async (_name: string, _options: unknown, run: (lock: unknown) => Promise<void>) => run({ name: _name }) },
})
Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true })

async function renderSync() {
  const { useOfflineOrderSync } = await import('@/features/sales/hooks/use-offline-order-sync')
  return renderHook(() => useOfflineOrderSync(STORE_ID))
}

beforeEach(() => {
  sales = []
  operations = []
  log = []
  announced = []
  createPosOrderAction.mockClear()
  syncOfflineCashShiftOperationAction.mockClear()
  syncImpl = async () => ok({ applied: true, shiftId: 'shift-new', conflict: false })
  window.addEventListener(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, onAnnounced)
})

afterEach(() => {
  cleanup()
  window.removeEventListener(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, onAnnounced)
})

describe('useOfflineOrderSync: shift operations in the round', () => {
  it('without shift operations the sales go as before and the cash sync action is never called', async () => {
    sales = [sale('s-1', '2026-11-15T10:00:00Z'), sale('s-2', '2026-11-15T09:00:00Z')]
    await renderSync()

    await waitFor(() => expect(sales).toHaveLength(0))
    expect(syncOfflineCashShiftOperationAction).not.toHaveBeenCalled()
    // Same order as selectSyncCandidates gives (queue order), not by time
    expect(log).toEqual(['sale:s-1(none)', 'sale:s-2(none)'])
  })

  it('offline shift: opening first, then its sales and movement with the server id, then its close (and after it)', async () => {
    operations = [
      op('close', closeOf({ clientReferenceId: REF }, '2026-11-15T12:00:00Z')),
      op('mov', movementOf({ clientReferenceId: REF }, '2026-11-15T11:00:00Z')),
      op(REF, openOf(REF, '2026-11-15T09:00:00Z')),
    ]
    sales = [
      sale('s-2', '2026-11-15T10:30:00Z', { cashShiftClientReferenceId: REF }),
      sale('s-1', '2026-11-15T10:00:00Z', { cashShiftClientReferenceId: REF }),
    ]
    await renderSync()

    await waitFor(() => expect(operations).toHaveLength(0))
    await waitFor(() => expect(sales).toHaveLength(0))
    expect(log).toEqual([
      `open:${REF}`,
      'sale:s-1(shift-new)',
      'sale:s-2(shift-new)',
      'movement:shift-new',
      'close:shift-new',
    ])
    // Every answer is announced to the POS shift provider
    expect(announced.map((detail) => detail.operation.kind)).toEqual(['open', 'movement', 'close'])
  })

  it('an opening answered with an error a retry cannot fix goes to review and holds back its shift', async () => {
    operations = [op(REF, openOf(REF, '2026-11-15T09:00:00Z')), op('close', closeOf({ clientReferenceId: REF }, '2026-11-15T12:00:00Z'))]
    sales = [sale('s-1', '2026-11-15T10:00:00Z', { cashShiftClientReferenceId: REF })]
    syncImpl = async () => ({ hasError: true, message: 'errors.cashRegisters.forbidden', payload: null })
    await renderSync()

    await waitFor(() => expect(operations.find((o) => o.id === REF)?.metadata.status).toBe('requires_review'))
    expect(operations.find((o) => o.id === REF)?.metadata.error).toBe('errors.cashRegisters.forbidden')
    expect(log).toEqual([`open:${REF}`])
    expect(sales).toHaveLength(1)
    expect(operations.find((o) => o.id === 'close')?.metadata.status).toBe('pending')
  })

  it('an opening with no answer goes back to "failed" (retried) and its shift waits', async () => {
    operations = [op(REF, openOf(REF, '2026-11-15T09:00:00Z'))]
    sales = [sale('s-1', '2026-11-15T10:00:00Z', { cashShiftClientReferenceId: REF })]
    syncImpl = async () => { throw new TypeError('Failed to fetch') }
    await renderSync()

    await waitFor(() => expect(operations[0]?.metadata.status).toBe('failed'))
    expect(operations[0].metadata.nextRetryAt).not.toBeNull()
    expect(createPosOrderAction).not.toHaveBeenCalled()
  })

  it('an opening waits for an earlier close of the same cashier that did not go up (review 2, finding 3)', async () => {
    operations = [
      op('prev-close', closeOf({ shiftId: 'old-shift' }, '2026-11-15T08:00:00Z')),
      op(REF, openOf(REF, '2026-11-15T08:30:00Z')),
    ]
    syncImpl = async (operation) => {
      if (operation.kind === 'close') throw new TypeError('Failed to fetch')
      return ok({ applied: true, shiftId: 'shift-new', conflict: false })
    }
    await renderSync()

    await waitFor(() => expect(operations.find((o) => o.id === 'prev-close')?.metadata.status).toBe('failed'))
    expect(log).toEqual(['close:old-shift'])
    expect(operations.find((o) => o.id === REF)?.metadata.status).toBe('pending')
  })

  it('the earlier close goes up first, then the opening in the same round', async () => {
    operations = [
      op(REF, openOf(REF, '2026-11-15T08:30:00Z')),
      op('prev-close', closeOf({ shiftId: 'old-shift' }, '2026-11-15T08:00:00Z')),
    ]
    await renderSync()

    await waitFor(() => expect(operations).toHaveLength(0))
    expect(log).toEqual(['close:old-shift', `open:${REF}`])
  })

  it('a close answered closedElsewhere stays in review with its own error, is announced, and does not hold anything back', async () => {
    operations = [op('close', closeOf({ shiftId: 'shift-1' }, '2026-11-15T12:00:00Z'))]
    syncImpl = async () => ok({ applied: true, shiftId: 'shift-1', conflict: true, closedElsewhere: true })
    await renderSync()

    await waitFor(() => expect(operations[0]?.metadata.status).toBe('requires_review'))
    expect(operations[0].metadata.error).toBe(CASH_SHIFT_CLOSE_SUPERSEDED_ERROR)
    expect(announced).toHaveLength(1)
    expect(announced[0].result.closedElsewhere).toBe(true)
  })

  it('an operation of another cashier or store is not sent', async () => {
    operations = [
      op('other-user', closeOf({ shiftId: 'shift-1' }, '2026-11-15T12:00:00Z'), { userId: 'user-2' }),
      op('other-store', closeOf({ shiftId: 'shift-1' }, '2026-11-15T12:00:00Z'), { storeId: 'store-2' }),
    ]
    const { result } = await renderSync()

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(syncOfflineCashShiftOperationAction).not.toHaveBeenCalled()
    // Neither shows on this cashier's panel
    expect(result.current.cashShiftOperations).toEqual([])
  })

  it('"Quitar" only removes an operation in review and tells the POS it did not apply', async () => {
    operations = [
      op('in-review', closeOf({ shiftId: 'shift-1' }, '2026-11-15T12:00:00Z'), {
        metadata: { ...meta('2026-11-15T12:00:00Z'), status: 'requires_review', error: 'errors.x' },
      }),
    ]
    syncImpl = async () => { throw new TypeError('Failed to fetch') }
    const { result } = await renderSync()
    await waitFor(() => expect(result.current.cashShiftOperations).toHaveLength(1))

    await act(async () => { await result.current.removeCashShiftOperation?.('in-review') })

    expect(operations).toHaveLength(0)
    expect(announced.at(-1)?.result).toEqual({ applied: false, shiftId: null, conflict: false })
  })

  it('"Quitar" does nothing on an operation that is not in review', async () => {
    operations = [op('pending', closeOf({ shiftId: 'shift-1' }, '2026-11-15T12:00:00Z'))]
    syncImpl = async () => { throw new TypeError('Failed to fetch') }
    const { result } = await renderSync()
    await waitFor(() => expect(operations[0]?.metadata.status).toBe('failed'))

    await act(async () => { await result.current.removeCashShiftOperation?.('pending') })

    expect(operations).toHaveLength(1)
  })
})
