/**
 * useMyCashShift and the device (cash registers stage 19, spec §4.16)
 *
 * - Decision 1 of Horacio: every load with a shift is kept on the device per
 *   user and store, and removed when the POS has no shift; a first load that
 *   fails (POS that starts without connection) goes on with that copy
 *   (`error`, with the data); a copy of a "Sin cajas" store is not used.
 * - A device-local shift (opened without connection) wins over the server's
 *   answer, and every load asks the server about it (`localClientReferenceId`).
 * - The server says it is already closed (`localShiftClosed`): it is dropped,
 *   the shift dropped from the copy and `onLocalShiftClosed` called once.
 * - A shift whose close is still in the queue is not shown (server `id:` or local `ref:`).
 * - `setLocalShift` writes the copy, and `setLocalShift(null)` leaves it without the shift.
 *
 * The action, the release flag, the queue owner and the queue (IndexedDB) are mocked.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import type { GetMyCashShiftResult, VisibleCashShiftSummary } from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PendingCashShiftOperation } from '@/features/sales/types/offline-queue.types'

const STORE = 'store-flag'
const USER = 'user-1'
const REF = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'
const DEVICE_KEY = `pos:cashShift:${USER}:${STORE}`

type ActionResult = ServerResponse<GetMyCashShiftResult>
let actionImpl: (storeId: string, reference?: string | null) => Promise<ActionResult> = async () => ok(answer())
const getMyCashShiftAction = mock((storeId: string, reference?: string | null) => actionImpl(storeId, reference))
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({ getMyCashShiftAction }))
mock.module('@/features/cash-registers/utils/is-cash-registers-available', () => ({
  isCashRegistersAvailable: (storeId: string) => storeId === STORE,
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER }))

let queuedOperations: PendingCashShiftOperation[] = []
mock.module('@/features/sales/data/pending-cash-shift-operations.data', () => ({
  enqueuePendingCashShiftOperation: async () => {},
  listPendingCashShiftOperations: async () => queuedOperations,
  updatePendingCashShiftOperation: async () => {},
  deletePendingCashShiftOperation: async () => {},
}))
mock.module('@/features/sales/data/pending-orders-queue.data', () => ({
  enqueuePendingOrder: async () => {},
  listPendingOrders: async () => [],
  updatePendingOrder: async () => {},
  deletePendingOrder: async () => {},
  getQueueStats: async () => ({ total: 0 }),
}))

const SERVER_SHIFT: VisibleCashShiftSummary = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-15T09:00:00Z'),
  salesCount: 3,
  movements: [],
  pendingSupplierPayments: [],
}

const LOCAL_SHIFT: VisibleCashShiftSummary = {
  ...SERVER_SHIFT,
  shiftId: '',
  clientReferenceId: REF,
  register: { id: 'register-2', name: 'Caja 2' },
  salesCount: 0,
}

function answer(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return { settings: { mode: 'REQUIRED', blindClose: false }, shift: null, canOperate: true, isSupervisor: false, isOwner: false, ...overrides }
}
function ok(payload: GetMyCashShiftResult): ActionResult {
  return { hasError: false, message: 'success.cashRegisters.shiftFetched', payload }
}

function storeOnDevice(data: GetMyCashShiftResult) {
  window.localStorage.setItem(DEVICE_KEY, JSON.stringify({ savedAt: '2026-11-15T09:00:00Z', data }))
}
function deviceCopy(): GetMyCashShiftResult | null {
  const raw = window.localStorage.getItem(DEVICE_KEY)
  return raw ? (JSON.parse(raw).data as GetMyCashShiftResult) : null
}

function queuedClose(shift: { shiftId?: string | null; clientReferenceId?: string | null }): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id: 'close-1',
    operation: {
      kind: 'close',
      storeId: STORE,
      shift: { shiftId: shift.shiftId ?? null, clientReferenceId: shift.clientReferenceId ?? null },
      countedCash: 0,
      withdrawal: 0,
      occurredAt: '2026-11-15T12:00:00Z',
    },
    userId: USER,
    storeId: STORE,
    metadata: { timestamp: '2026-11-15T12:00:00Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
  }
}

async function renderShift(onLocalShiftClosed?: () => void) {
  const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
  return renderHook(() => useMyCashShift(STORE, { onLocalShiftClosed }))
}

beforeEach(() => {
  window.localStorage.clear()
  queuedOperations = []
  getMyCashShiftAction.mockClear()
  actionImpl = async () => ok(answer())
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('useMyCashShift: the copy kept on the device (decision 1)', () => {
  it('a load with a shift is kept on the device; a later load without one keeps the copy without the shift', async () => {
    actionImpl = async () => ok(answer({ shift: SERVER_SHIFT }))
    const { result } = await renderShift()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(deviceCopy()?.shift?.shiftId).toBe('shift-1')

    actionImpl = async () => ok(answer({ shift: null }))
    await act(async () => { await result.current.refresh() })
    expect(result.current.data?.shift).toBeNull()
    expect(deviceCopy()?.shift ?? null).toBeNull() // the copy stays (row 28) but without the shift
  })

  it('a POS that starts without connection goes on with the copy: "error" with the kept shift (dates revived)', async () => {
    storeOnDevice(answer({ shift: SERVER_SHIFT }))
    actionImpl = async () => { throw new TypeError('Failed to fetch') }
    const { result } = await renderShift()

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
    expect(result.current.data?.shift?.openedAt).toBeInstanceOf(Date)
  })

  it('without a copy, a failed first load still shows nothing', async () => {
    actionImpl = async () => { throw new TypeError('Failed to fetch') }
    const { result } = await renderShift()

    await waitFor(() => expect(getMyCashShiftAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.status).toBe('unavailable'))
  })

  it('a copy from a "Sin cajas" store is not used', async () => {
    storeOnDevice(answer({ settings: { mode: 'DISABLED', blindClose: false }, shift: SERVER_SHIFT }))
    actionImpl = async () => { throw new TypeError('Failed to fetch') }
    const { result } = await renderShift()

    await waitFor(() => expect(getMyCashShiftAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.status).toBe('unavailable'))
  })

  it('setLocalShift writes the copy, and null leaves it without the shift', async () => {
    const { result } = await renderShift()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.setLocalShift?.(LOCAL_SHIFT))
    expect(result.current.data?.shift?.clientReferenceId).toBe(REF)
    expect(deviceCopy()?.shift?.clientReferenceId).toBe(REF)

    act(() => result.current.setLocalShift?.(null))
    expect(result.current.data?.shift).toBeNull()
    expect(deviceCopy()?.shift ?? null).toBeNull() // the copy stays (row 28) but without the shift
  })
})

describe('useMyCashShift: the device-local shift', () => {
  it('wins over the server answer, and the load asks the server about its reference', async () => {
    storeOnDevice(answer({ shift: LOCAL_SHIFT }))
    actionImpl = async () => ok(answer({ shift: null, localShiftClosed: false }))
    const { result } = await renderShift()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(getMyCashShiftAction).toHaveBeenCalledWith(STORE, REF)
    expect(result.current.data?.shift?.clientReferenceId).toBe(REF)
    // `localShiftClosed` is consumed by the hook, not passed on
    expect(result.current.data).not.toHaveProperty('localShiftClosed')
  })

  it('the server says it is already closed (localShiftClosed): dropped from the copy, callback once (review 2, finding 1)', async () => {
    storeOnDevice(answer({ shift: LOCAL_SHIFT }))
    actionImpl = async () => ok(answer({ shift: null, localShiftClosed: true }))
    const onLocalShiftClosed = mock(() => {})
    const { result } = await renderShift(onLocalShiftClosed)

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()
    expect(deviceCopy()?.shift ?? null).toBeNull() // the copy stays (row 28) but without the shift
    expect(onLocalShiftClosed).toHaveBeenCalledTimes(1)

    // The next load no longer asks, and does not warn again
    actionImpl = async () => ok(answer({ shift: null }))
    await act(async () => { await result.current.refresh() })
    expect(getMyCashShiftAction).toHaveBeenLastCalledWith(STORE)
    expect(onLocalShiftClosed).toHaveBeenCalledTimes(1)
  })

  it('a local shift whose close is in the queue is not shown (POS without a shift)', async () => {
    storeOnDevice(answer({ shift: LOCAL_SHIFT }))
    queuedOperations = [queuedClose({ clientReferenceId: REF })]
    actionImpl = async () => ok(answer({ shift: null, localShiftClosed: false }))
    const { result } = await renderShift()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()
    expect(deviceCopy()?.shift ?? null).toBeNull() // the copy stays (row 28) but without the shift
  })
})

describe('useMyCashShift: a server shift whose close is still in the queue (minor 2)', () => {
  it('is not shown even though the server still answers it open', async () => {
    queuedOperations = [queuedClose({ shiftId: 'shift-1' })]
    actionImpl = async () => ok(answer({ shift: SERVER_SHIFT }))
    const { result } = await renderShift()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()
    expect(deviceCopy()?.shift ?? null).toBeNull() // the copy stays (row 28) but without the shift
  })

  it('a close of another shift, or one superseded by someone else, hides nothing', async () => {
    queuedOperations = [
      queuedClose({ shiftId: 'shift-0' }),
      {
        ...queuedClose({ shiftId: 'shift-1' }),
        id: 'close-2',
        metadata: { ...queuedClose({}).metadata, status: 'requires_review', error: 'cash-shift-close-superseded' },
      },
    ]
    actionImpl = async () => ok(answer({ shift: SERVER_SHIFT }))
    const { result } = await renderShift()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
  })
})
