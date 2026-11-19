/**
 * POS components without connection (cash registers stage 19, spec §4.16)
 *
 * OpenCashShiftDialog:
 * - offline (the browser says so): the register list kept on the device, with
 *   its notice; the opening goes to the queue with a `clientReferenceId` and
 *   the POS goes on with a device-local shift; nothing is sent to the server;
 * - no answer from the server although online: queued with the SAME
 *   reference the online call sent (never recorded twice);
 * - a previous close of this user still in the queue (review 2, finding 3):
 *   "pending" online → notice, the opening is not sent; "pending" offline →
 *   queued behind it; "review" → notice and "Abrir caja" disabled.
 *
 * PosOfflineCashShiftOperations (panel "Operaciones de caja"):
 * - one line per operation with its status; "Reintentar ahora" for any not
 *   uploading; "Quitar" (with confirmation) only in review;
 * - a close that found its shift closed by someone else (`requires_review`
 *   with its own error) shows the count and the withdrawal and only "Quitar";
 * - nothing without operations.
 *
 * The actions, the queue (IndexedDB), the queue owner and the toasts are mocked.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import type {
  GetMyCashShiftResult,
  OfflineCashShiftOperation,
  OpenableCashRegisterRow,
  OpenCashShiftInput,
  OpenCashShiftResult,
  PosCashShiftContextValue,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { CASH_SHIFT_CLOSE_SUPERSEDED_ERROR } from '@/features/sales/constants/offline-queue'
import type { OfflineQueueState, PendingCashShiftOperation } from '@/features/sales/types/offline-queue.types'
import messages from '@/messages/es.json'

import type { ReactElement } from 'react'

const tDialog = messages.store.cashRegisters.openShiftDialog
const tOps = messages.store.sales.offline.cashShiftOperations
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

type RegistersAnswer = ServerResponse<OpenableCashRegisterRow[]>
let registersImpl: () => Promise<RegistersAnswer> = async () => ({ hasError: false, message: '', payload: FREE_REGISTER })
const listOpenableRegistersAction = mock(() => registersImpl())
mock.module('@/features/cash-registers/actions/list-openable-registers.action', () => ({ listOpenableRegistersAction }))

let openImpl: (input: OpenCashShiftInput) => Promise<ServerResponse<OpenCashShiftResult>> = async (input) => ({
  hasError: false,
  message: 'success.cashRegisters.shiftOpened',
  payload: {
    shiftId: 'shift-new',
    registerId: input.registerId,
    registerName: 'Caja principal',
    branchId: input.branchId,
    openedAt: new Date(),
    openingExpectedCash: 0,
    openingCountedCash: input.countedCash,
    openingDifference: 0,
  },
})
const openCashShiftAction = mock((input: OpenCashShiftInput) => openImpl(input))
mock.module('@/features/cash-registers/actions/open-cash-shift.action', () => ({ openCashShiftAction }))

const toasts: Array<{ kind: string; message: string }> = []
mock.module('sonner', () => ({
  toast: {
    error: (message: string) => { toasts.push({ kind: 'error', message }) },
    success: (message: string) => { toasts.push({ kind: 'success', message }) },
    info: (message: string) => { toasts.push({ kind: 'info', message }) },
    warning: (message: string) => { toasts.push({ kind: 'warning', message }) },
  },
}))

mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => 'user-1' }))

let queuedOperations: PendingCashShiftOperation[] = []
const enqueued: PendingCashShiftOperation[] = []
mock.module('@/features/sales/data/pending-cash-shift-operations.data', () => ({
  enqueuePendingCashShiftOperation: async (operation: PendingCashShiftOperation) => { enqueued.push(operation) },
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

const FREE_REGISTER: OpenableCashRegisterRow[] = [{ id: 'r-free', name: 'Caja principal', lastClosedCash: 0, status: 'FREE' }]

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value })
}

function answer(): GetMyCashShiftResult {
  return { settings: { mode: 'REQUIRED', blindClose: false }, shift: null, canOperate: true, isSupervisor: false, isOwner: false }
}

function ctxValue(setLocalShift: (shift: VisibleCashShiftSummary | null) => void): PosCashShiftContextValue {
  return {
    status: 'ready',
    data: answer(),
    refresh: mock(async () => null),
    setLocalShift,
    mode: 'REQUIRED',
    shift: null,
    cashShiftId: null,
    isSaleBlocked: true,
    isSaleGatePending: false,
    isOpenDialogOpen: true,
    setOpenDialogOpen: mock(() => {}),
    requestOpenDialog: mock(() => {}),
  }
}

async function renderWithShift(ui: ReactElement, value: PosCashShiftContextValue) {
  const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
  return render(<PosCashShiftContext.Provider value={value}>{ui}</PosCashShiftContext.Provider>)
}

function closeOperation(status: PendingCashShiftOperation['metadata']['status'], error: string | null = null): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id: 'close-1',
    operation: { kind: 'close', storeId: 'store-1', shift: { shiftId: 'old-shift', clientReferenceId: null }, countedCash: 1500, withdrawal: 500, occurredAt: '2026-11-15T08:00:00Z' },
    userId: 'user-1',
    storeId: 'store-1',
    metadata: { timestamp: '2026-11-15T08:00:00Z', retryCount: 1, status, error, lastAttemptAt: null, nextRetryAt: null },
  }
}

beforeEach(() => {
  window.localStorage.clear()
  listOpenableRegistersAction.mockClear()
  openCashShiftAction.mockClear()
  registersImpl = async () => ({ hasError: false, message: '', payload: FREE_REGISTER })
  toasts.length = 0
  queuedOperations = []
  enqueued.length = 0
  setOnline(true)
})

afterEach(() => {
  cleanup()
  setOnline(true)
  window.localStorage.clear()
})

describe('OpenCashShiftDialog without connection', () => {
  async function renderDialog() {
    const { OpenCashShiftDialog } = await import('@/features/cash-registers/components/pos/open-cash-shift-dialog')
    const onOpened = mock(() => {})
    const onOpenChange = mock(() => {})
    const setLocalShift = mock((shift: VisibleCashShiftSummary | null) => { void shift })
    const view = await renderWithShift(
      <OpenCashShiftDialog
        storeId="store-1"
        branches={[{ id: 'branch-1', name: 'Centro' }]}
        branchesStatus="ready"
        onRetryBranches={() => {}}
        defaultBranchId="branch-1"
        onOpenChange={onOpenChange}
        onOpened={onOpened}
      />,
      ctxValue(setLocalShift),
    )
    return { view, onOpened, onOpenChange, setLocalShift }
  }

  async function countAndSubmit(view: Awaited<ReturnType<typeof renderDialog>>['view'], amount = '0') {
    const input = await waitFor(() => view.getByLabelText(/Contaste/) as HTMLInputElement)
    fireEvent.change(input, { target: { value: amount } })
    fireEvent.blur(input)
    fireEvent.click(view.getAllByRole('button', { name: tDialog.submit }).at(-1) as HTMLElement)
  }

  it('offline: the register list kept on the device, with its notice; the opening goes to the queue, never to the server', async () => {
    window.localStorage.setItem('pos:openableRegisters:store-1:branch-1', JSON.stringify(FREE_REGISTER))
    registersImpl = async () => { throw new TypeError('Failed to fetch') }
    setOnline(false)
    const { view, onOpened, setLocalShift } = await renderDialog()

    await waitFor(() => expect(view.getByText(tDialog.offlineNotice)).toBeTruthy())
    await countAndSubmit(view)

    await waitFor(() => expect(enqueued).toHaveLength(1))
    expect(openCashShiftAction).not.toHaveBeenCalled()
    const queued = enqueued[0]
    expect(queued.operation).toMatchObject({ kind: 'open', storeId: 'store-1', branchId: 'branch-1', registerId: 'r-free', registerName: 'Caja principal', branchName: 'Centro', countedCash: 0 })
    const reference = (queued.operation as Extract<OfflineCashShiftOperation, { kind: 'open' }>).clientReferenceId
    expect(reference).toMatch(UUID)
    expect(queued.id).toBe(reference)

    await waitFor(() => expect(setLocalShift).toHaveBeenCalledTimes(1))
    expect(setLocalShift.mock.calls[0][0]).toMatchObject({ shiftId: '', clientReferenceId: reference, register: { id: 'r-free' } })
    expect(onOpened).toHaveBeenCalledTimes(1)
    expect(toasts).toContainEqual({ kind: 'success', message: tDialog.queued })
  })

  it('offline without a kept list: says the registers could not be loaded', async () => {
    registersImpl = async () => { throw new TypeError('Failed to fetch') }
    setOnline(false)
    const { view } = await renderDialog()

    await waitFor(() => expect(view.getByText(tDialog.registersError)).toBeTruthy())
  })

  it('online with no answer: queued with the SAME reference the online call sent', async () => {
    openImpl = async () => { throw new TypeError('Failed to fetch') }
    const { view, setLocalShift } = await renderDialog()

    await countAndSubmit(view)

    await waitFor(() => expect(enqueued).toHaveLength(1))
    const sent = openCashShiftAction.mock.calls[0][0].clientReferenceId ?? ''
    expect(sent).toMatch(UUID)
    expect((enqueued[0].operation as Extract<OfflineCashShiftOperation, { kind: 'open' }>).clientReferenceId).toBe(sent)
    await waitFor(() => expect(setLocalShift).toHaveBeenCalledTimes(1))
  })

  it('a previous close still uploading, online: notice, and the opening is not sent nor queued', async () => {
    queuedOperations = [closeOperation('pending')]
    const { view } = await renderDialog()

    await waitFor(() => expect(view.getByText(tDialog.previousClosePending)).toBeTruthy())
    await countAndSubmit(view)

    await waitFor(() => expect(toasts).toContainEqual({ kind: 'info', message: tDialog.previousClosePending }))
    expect(openCashShiftAction).not.toHaveBeenCalled()
    expect(enqueued).toHaveLength(0)
  })

  it('a previous close still uploading, offline: the opening is queued (it will go up after the close)', async () => {
    queuedOperations = [closeOperation('failed')]
    window.localStorage.setItem('pos:openableRegisters:store-1:branch-1', JSON.stringify(FREE_REGISTER))
    registersImpl = async () => { throw new TypeError('Failed to fetch') }
    setOnline(false)
    const { view } = await renderDialog()

    await waitFor(() => expect(view.getByText(tDialog.previousClosePending)).toBeTruthy())
    await countAndSubmit(view)

    await waitFor(() => expect(enqueued).toHaveLength(1))
    expect(enqueued[0].operation.kind).toBe('open')
    expect(openCashShiftAction).not.toHaveBeenCalled()
  })

  it('a previous close in review: notice and "Abrir caja" disabled', async () => {
    queuedOperations = [closeOperation('requires_review', 'errors.cashRegisters.forbidden')]
    const { view } = await renderDialog()

    await waitFor(() => expect(view.getByText(tDialog.previousCloseInReview)).toBeTruthy())
    await waitFor(() => view.getByLabelText(/Contaste/))
    const submit = view.getAllByRole('button', { name: tDialog.submit }).at(-1) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
  })

  it('a close superseded by someone else (in review with its own error) does not block the opening', async () => {
    queuedOperations = [closeOperation('requires_review', CASH_SHIFT_CLOSE_SUPERSEDED_ERROR)]
    const { view } = await renderDialog()

    await countAndSubmit(view)
    await waitFor(() => expect(openCashShiftAction).toHaveBeenCalledTimes(1))
    expect(view.queryByText(tDialog.previousCloseInReview)).toBeNull()
  })
})

describe('PosOfflineCashShiftOperations (panel "Operaciones de caja")', () => {
  function queue(operations: PendingCashShiftOperation[]): OfflineQueueState & {
    retryCashShiftOperationNow: ReturnType<typeof mock>
    removeCashShiftOperation: ReturnType<typeof mock>
  } {
    return {
      orders: [],
      waitingOtherOwner: 0,
      retryNow: async () => {},
      removeLocal: async () => {},
      cashShiftOperations: operations,
      retryCashShiftOperationNow: mock(async () => {}),
      removeCashShiftOperation: mock(async () => {}),
    }
  }

  async function renderPanel(state: OfflineQueueState) {
    const { PosOfflineCashShiftOperations } = await import('@/features/sales/components/pos-offline-cash-shift-operations')
    return render(<PosOfflineCashShiftOperations queue={state} />)
  }

  const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ')

  it('nothing without operations', async () => {
    const view = await renderPanel(queue([]))
    expect(view.container.innerHTML).toBe('')
  })

  it('one line per operation with its status; "Reintentar ahora" but no "Quitar" while pending', async () => {
    const open: PendingCashShiftOperation = {
      ...closeOperation('pending'),
      id: 'open-1',
      operation: { kind: 'open', storeId: 'store-1', branchId: 'b1', registerId: 'r1', registerName: 'Caja 2', branchName: 'Centro', countedCash: 0, clientReferenceId: 'x', occurredAt: '2026-11-15T09:00:00Z' },
    }
    const state = queue([open])
    const view = await renderPanel(state)

    expect(view.getByText(tOps.title)).toBeTruthy()
    expect(view.getByText('Apertura de Caja 2 (Centro)')).toBeTruthy()
    expect(view.getByText(messages.store.sales.offline.status.pending)).toBeTruthy()
    expect(view.queryByRole('button', { name: tOps.remove })).toBeNull()

    fireEvent.click(view.getByRole('button', { name: messages.store.sales.offline.retryNow }))
    expect(state.retryCashShiftOperationNow).toHaveBeenCalledWith('open-1')
  })

  it('in review: the server reason, "Reintentar ahora" and "Quitar" with a confirmation', async () => {
    const state = queue([closeOperation('requires_review', 'errors.cashRegisters.forbidden')])
    const view = await renderPanel(state)

    expect(view.getByText(messages.store.sales.offline.status.requires_review)).toBeTruthy()
    expect(view.getByText(messages.errors.cashRegisters.forbidden)).toBeTruthy()
    expect(view.getByRole('button', { name: messages.store.sales.offline.retryNow })).toBeTruthy()

    fireEvent.click(view.getByRole('button', { name: tOps.remove }))
    await waitFor(() => expect(view.getByText(tOps.removeTitle)).toBeTruthy())
    fireEvent.click(view.getAllByRole('button', { name: tOps.removeConfirm }).at(-1) as HTMLElement)
    await waitFor(() => expect(state.removeCashShiftOperation).toHaveBeenCalledWith('close-1'))
  })

  it('a close superseded by someone else: the count and the withdrawal, and only "Quitar"', async () => {
    const view = await renderPanel(queue([closeOperation('requires_review', CASH_SHIFT_CLOSE_SUPERSEDED_ERROR)]))

    expect(view.getByText((text) => text.includes(`Tu conteo fue ${money(1500)} (retiro ${money(500)})`))).toBeTruthy()
    expect(view.queryByRole('button', { name: messages.store.sales.offline.retryNow })).toBeNull()
    expect(view.getByRole('button', { name: tOps.remove })).toBeTruthy()
  })

  it('while uploading: no buttons', async () => {
    const view = await renderPanel(queue([closeOperation('syncing')]))
    expect(view.getByText(messages.store.sales.offline.status.syncing)).toBeTruthy()
    expect(view.queryByRole('button')).toBeNull()
  })

  it('a movement says income or expense with its amount', async () => {
    const movement: PendingCashShiftOperation = {
      ...closeOperation('pending'),
      id: 'mov-1',
      operation: { kind: 'movement', storeId: 'store-1', shift: { shiftId: 's1', clientReferenceId: null }, type: 'EXPENSE', category: 'OTHER_EXPENSE', amount: 250, reason: 'Hielo', occurredAt: '2026-11-15T10:00:00Z' },
    }
    const view = await renderPanel(queue([movement]))
    expect(view.getByText(`Egreso de ${money(250)}`)).toBeTruthy()
  })
})
