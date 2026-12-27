/**
 * POS Cash Movements, Panel and Bar Tests (cash registers stage 10, spec §4.7, §6.1)
 *
 * - CashMovementDialog: categories by type (never the closing withdrawal), a
 *   category of the other type is cleared, the supplier only (and always) for
 *   the two supplier categories, and what each server error does.
 * - CashSupplierNameField: asks 250 ms after the last keystroke, picking a
 *   suggestion writes it, the one equal to the typed text is not shown.
 * - CashMovementList: voided struck through with its reason, "registrado al
 *   cierre", and where "Anular" shows.
 * - VoidCashMovementDialog: a reason is required, and what each server error does.
 * - PosCashShiftPanel: totals only when the server sent them (blind close),
 *   "Ingreso/Egreso" and "Anular" only with "Registrar movimientos", "Cerrar
 *   caja" closes the panel and opens the close dialog.
 * - PosCashShiftBar: a click on the shift opens the panel; outside the
 *   dialogs provider it does nothing and does not fail.
 */

import { act, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import type {
  CashShiftMovementRow,
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  PosCashShiftDialogsContextValue,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import messages from '@/messages/es.json'

import type { CashMovementType } from '@prisma/client'
import type { ReactElement } from 'react'

// The first render of each block also pays the dynamic imports: slow when the runner is busy
setDefaultTimeout(30000)

type MovementResponse = ServerResponse<CashShiftMovementRow>

let createImpl: (input: Record<string, unknown>) => Promise<MovementResponse> = async () => ({ hasError: false, message: '', payload: null })
const createCashMovementAction = mock((input: Record<string, unknown>) => createImpl(input))
mock.module('@/features/cash-registers/actions/create-cash-movement.action', () => ({ createCashMovementAction }))

let voidImpl: (input: Record<string, unknown>) => Promise<MovementResponse> = async () => ({ hasError: false, message: '', payload: null })
const voidCashMovementAction = mock((input: Record<string, unknown>) => voidImpl(input))
mock.module('@/features/cash-registers/actions/void-cash-movement.action', () => ({ voidCashMovementAction }))

let suppliersImpl: (storeId: string, query: string) => Promise<ServerResponse<string[]>> = async () => ({ hasError: false, message: '', payload: [] })
const listCashSupplierNamesAction = mock((storeId: string, query: string) => suppliersImpl(storeId, query))
mock.module('@/features/cash-registers/actions/list-cash-supplier-names.action', () => ({ listCashSupplierNamesAction }))

mock.module('sonner', () => ({ toast: { error: () => {}, success: () => {}, warning: () => {}, promise: (p: Promise<unknown>, opts: { success?: (r: unknown) => string; error?: (e: Error) => string }) => { p.then((r) => { opts.success?.(r); }).catch((e) => { opts.error?.(e); }); return p }, } }))

const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ')
const tDialog = messages.store.cashRegisters.movementDialog
const tCategory = messages.store.cashRegisters.categories
const tPanel = messages.store.cashRegisters.shiftPanel

function movement(overrides: Partial<CashShiftMovementRow> = {}): CashShiftMovementRow {
  return {
    id: 'm1',
    type: 'EXPENSE',
    category: 'STORE_EXPENSE',
    amount: 1000,
    reason: 'Bolsas',
    createdAt: new Date('2026-11-12T13:00:00Z'),
    createdByUserId: 'u1',
    voidedAt: null,
    ...overrides,
  }
}

const SHIFT: VisibleCashShiftSummary = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 3,
  movements: [movement()],
  pendingSupplierPayments: [],
}

function answer(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return {
    settings: { mode: 'OPTIONAL', blindClose: false, closeTolerance: 0 },
    shift: SHIFT,
    canOperate: true,
    canRecordMovements: true,
    isSupervisor: false,
    isOwner: false,
    ...overrides,
  }
}

function ctxValue(data: GetMyCashShiftResult | null, overrides: Partial<PosCashShiftContextValue> = {}): PosCashShiftContextValue {
  const mode = data?.settings.mode ?? null
  const shift = mode && mode !== 'DISABLED' ? (data?.shift ?? null) : null
  return {
    status: 'ready',
    data,
    refresh: mock(async () => null),
    mode,
    shift,
    cashShiftId: shift?.shiftId ?? null,
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen: false,
    setOpenDialogOpen: mock(() => {}),
    requestOpenDialog: mock(() => {}),
    ...overrides,
  }
}

/** The categories the hidden native select of Radix offers (one option per item). */
function nativeOptions(): string[] {
  return Array.from(document.querySelectorAll('select option'))
    .map((option) => option.textContent ?? '')
    .filter(Boolean)
}

function nativeSelect(): HTMLSelectElement {
  return document.querySelector('select') as HTMLSelectElement
}

function typeNumber(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
}

beforeEach(() => {
  createCashMovementAction.mockClear()
  voidCashMovementAction.mockClear()
  listCashSupplierNamesAction.mockClear()
  createImpl = async () => ({ hasError: false, message: '', payload: null })
  voidImpl = async () => ({ hasError: false, message: '', payload: null })
  suppliersImpl = async () => ({ hasError: false, message: '', payload: [] })
})

afterEach(cleanup)

describe('CashMovementDialog', () => {
  async function renderDialog(initialType: CashMovementType = 'INCOME') {
    const { CashMovementDialog } = await import('@/features/cash-registers/components/pos/cash-movement-dialog')
    const onOpenChange = mock((open: boolean) => { void open })
    const onDone = mock(() => {})
    const view = render(
      <CashMovementDialog storeId="store-1" shiftId="shift-1" initialType={initialType} onOpenChange={onOpenChange} onDone={onDone} />,
    )
    return { view, onOpenChange, onDone }
  }

  async function fillAndSubmit(view: ReturnType<typeof render>, category: string, extra: () => void = () => {}) {
    fireEvent.change(nativeSelect(), { target: { value: category } })
    typeNumber(view.getByLabelText(/^Monto/), '1000')
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Prueba' } })
    extra()
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }))
  }

  it('the categories follow the type and the closing withdrawal never shows', async () => {
    const { view } = await renderDialog('INCOME')
    expect(nativeOptions()).toEqual([tCategory.CHANGE_FUND, tCategory.OWNER_CONTRIBUTION, tCategory.SUPPLIER_REFUND, tCategory.OTHER_INCOME])

    fireEvent.click(view.getByRole('button', { name: 'Egreso' }))
    await waitFor(() => expect(nativeOptions()).toContain(tCategory.STORE_EXPENSE))
    expect(nativeOptions()).toEqual([
      tCategory.SUPPLIER_PAYMENT,
      tCategory.STORE_EXPENSE,
      tCategory.SALARY_ADVANCE,
      tCategory.OWNER_WITHDRAWAL,
      tCategory.OTHER_EXPENSE,
    ])
    expect(nativeOptions()).not.toContain(tCategory.CLOSING_WITHDRAWAL)
  })

  it('switching the type clears a category that no longer applies', async () => {
    const { view } = await renderDialog('INCOME')
    // The trigger shows the placeholder while no category is picked (the hidden
    // native select falls back to its first option, so its value says nothing)
    expect(view.getByText(tDialog.categoryPlaceholder)).toBeTruthy()
    fireEvent.change(nativeSelect(), { target: { value: 'CHANGE_FUND' } })
    await waitFor(() => expect(view.queryByText(tDialog.categoryPlaceholder)).toBeNull())

    fireEvent.click(view.getByRole('button', { name: 'Egreso' }))
    await waitFor(() => expect(view.getByText(tDialog.categoryPlaceholder)).toBeTruthy())
    // And it is really empty: submitting asks for it
    typeNumber(view.getByLabelText(/^Monto/), '1000')
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Prueba' } })
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }))
    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())
    expect(createCashMovementAction).not.toHaveBeenCalled()
  })

  it('a supplier category asks for the supplier and does not submit without it', async () => {
    const { view } = await renderDialog('EXPENSE')
    expect(view.queryByLabelText(/^Proveedor/)).toBeNull()

    await fillAndSubmit(view, 'SUPPLIER_PAYMENT')
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.supplierNameRequired)).toBeTruthy())
    expect(createCashMovementAction).not.toHaveBeenCalled()

    fireEvent.change(view.getByLabelText(/^Proveedor/), { target: { value: '  Distribuidora Sur ' } })
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }))
    await waitFor(() => expect(createCashMovementAction).toHaveBeenCalledTimes(1))
    expect(createCashMovementAction.mock.calls[0][0]).toEqual({
      shiftId: 'shift-1',
      type: 'EXPENSE',
      category: 'SUPPLIER_PAYMENT',
      amount: 1000,
      reason: 'Prueba',
      supplierName: 'Distribuidora Sur',
    })
  })

  it('"Devolución de proveedor" (income) also asks for the supplier', async () => {
    const { view } = await renderDialog('INCOME')
    fireEvent.change(nativeSelect(), { target: { value: 'SUPPLIER_REFUND' } })
    await waitFor(() => expect(view.getByLabelText(/^Proveedor/)).toBeTruthy())
  })

  it('another category does not send a supplier, even one typed before switching', async () => {
    const { view } = await renderDialog('EXPENSE')
    fireEvent.change(nativeSelect(), { target: { value: 'SUPPLIER_PAYMENT' } })
    await waitFor(() => expect(view.getByLabelText(/^Proveedor/)).toBeTruthy())
    fireEvent.change(view.getByLabelText(/^Proveedor/), { target: { value: 'Distribuidora Sur' } })

    await fillAndSubmit(view, 'STORE_EXPENSE')
    await waitFor(() => expect(createCashMovementAction).toHaveBeenCalledTimes(1))
    expect(createCashMovementAction.mock.calls[0][0]).toMatchObject({ category: 'STORE_EXPENSE', supplierName: undefined })
  })

  it('amount and reason are required', async () => {
    const { view } = await renderDialog('INCOME')
    fireEvent.change(nativeSelect(), { target: { value: 'CHANGE_FUND' } })
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }))
    await waitFor(() => expect(view.getAllByText(messages.errors.required).length).toBeGreaterThan(0))
    expect(createCashMovementAction).not.toHaveBeenCalled()
  })

  it('recorded: reloads and closes', async () => {
    const { view, onDone, onOpenChange } = await renderDialog('INCOME')
    await fillAndSubmit(view, 'CHANGE_FUND')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(createCashMovementAction.mock.calls[0][0]).toEqual({
      shiftId: 'shift-1',
      type: 'INCOME',
      category: 'CHANGE_FUND',
      amount: 1000,
      reason: 'Prueba',
      supplierName: undefined,
    })
  })

  for (const message of [CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN, CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND]) {
    it(`${message}: reloads and closes`, async () => {
      createImpl = async () => ({ hasError: true, message, payload: null })
      const { view, onDone, onOpenChange } = await renderDialog('INCOME')
      await fillAndSubmit(view, 'CHANGE_FUND')
      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  }

  it('FORBIDDEN: reloads and stays open', async () => {
    createImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN, payload: null })
    const { view, onDone, onOpenChange } = await renderDialog('INCOME')
    await fillAndSubmit(view, 'CHANGE_FUND')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  // Without "Registrar movimientos" the store guard answers first (stage 20 manual test)
  it('NO_PERMISSION from the store guard: reloads and stays open, like FORBIDDEN', async () => {
    createImpl = async () => ({ hasError: true, message: STORE_ERROR_MESSAGES.NO_PERMISSION, payload: null })
    const { view, onDone, onOpenChange } = await renderDialog('INCOME')
    await fillAndSubmit(view, 'CHANGE_FUND')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('another error (AMOUNT_INVALID): neither reloads nor closes', async () => {
    createImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, payload: null })
    const { view, onDone, onOpenChange } = await renderDialog('INCOME')
    await fillAndSubmit(view, 'CHANGE_FUND')
    await waitFor(() => expect(createCashMovementAction).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(onDone).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})

describe('CashSupplierNameField', () => {
  async function renderField() {
    const { CashSupplierNameField } = await import('@/features/cash-registers/components/pos/cash-supplier-name-field')
    const { FormProvider, useForm } = await import('react-hook-form')
    function Host() {
      const methods = useForm({ defaultValues: { supplierName: '' } })
      return (
        <FormProvider {...methods}>
          <CashSupplierNameField storeId="store-1" name="supplierName" label="Proveedor" />
        </FormProvider>
      )
    }
    return render(<Host />)
  }

  it('asks 250 ms after the last keystroke, once, with the trimmed text', async () => {
    const view = await renderField()
    const input = view.getByLabelText(/Proveedor/)
    fireEvent.change(input, { target: { value: 'Di' } })
    fireEvent.change(input, { target: { value: 'Dis ' } })
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(listCashSupplierNamesAction).not.toHaveBeenCalled()

    await waitFor(() => expect(listCashSupplierNamesAction).toHaveBeenCalledTimes(1))
    expect(listCashSupplierNamesAction.mock.calls[0]).toEqual(['store-1', 'Dis'])
  })

  it('picking a suggestion writes it; the one equal to the typed text is not offered', async () => {
    suppliersImpl = async () => ({ hasError: false, message: '', payload: ['Distribuidora Sur', 'Distribuidora Norte'] })
    const view = await renderField()
    const input = view.getByLabelText(/Proveedor/) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Dist' } })

    const list = await waitFor(() => view.getByRole('list', { name: tDialog.supplierSuggestions }))
    expect(Array.from(list.querySelectorAll('[role="listitem"]')).map((item) => item.textContent)).toEqual([
      'Distribuidora Sur',
      'Distribuidora Norte',
    ])
    fireEvent.click(view.getByText('Distribuidora Sur'))

    await waitFor(() => expect(input.value).toBe('Distribuidora Sur'))
    await waitFor(() => expect(listCashSupplierNamesAction).toHaveBeenCalledTimes(2))
    // The exact match is no longer offered; the other one still is
    await waitFor(() => expect(view.queryByText('Distribuidora Sur')).toBeNull())
    expect(view.getByText('Distribuidora Norte')).toBeTruthy()
  })

  it('an empty text asks nothing and a failed request shows no suggestions', async () => {
    suppliersImpl = async () => { throw new Error('offline') }
    const view = await renderField()
    const input = view.getByLabelText(/Proveedor/)
    fireEvent.change(input, { target: { value: '   ' } })
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(listCashSupplierNamesAction).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: 'Dist' } })
    await waitFor(() => expect(listCashSupplierNamesAction).toHaveBeenCalledTimes(1))
    expect(view.queryAllByRole('listitem')).toHaveLength(0)
  })
})

describe('CashMovementList', () => {
  async function renderList(movements: CashShiftMovementRow[], canVoid = true) {
    const { CashMovementList } = await import('@/features/cash-registers/components/cash-movement-list')
    const onVoided = mock(() => {})
    const view = render(<CashMovementList movements={movements} canVoid={canVoid} onVoided={onVoided} />)
    return { view, onVoided }
  }

  it('empty: says so', async () => {
    const { view } = await renderList([])
    expect(view.getByText(messages.store.cashRegisters.movementList.empty)).toBeTruthy()
  })

  it('a voided movement is struck through, with its reason and without "Anular"', async () => {
    const { view } = await renderList([
      movement({ id: 'v', voidedAt: new Date(), voidReason: 'Lo cargué dos veces' }),
    ])
    const category = view.getByText(tCategory.STORE_EXPENSE)
    expect(category.className).toContain('line-through')
    expect(view.getByText('Anulado')).toBeTruthy()
    expect(view.getByText('Anulado: Lo cargué dos veces')).toBeTruthy()
    expect(view.getByText(`− ${money(1000)}`).className).toContain('line-through')
    expect(view.queryByRole('button', { name: /^Anular/ })).toBeNull()
  })

  it('"registrado al cierre" only with recordedAfterReveal; the supplier goes before the reason', async () => {
    const { view } = await renderList([
      movement({ id: 'a', recordedAfterReveal: true, category: 'SUPPLIER_PAYMENT', supplierName: 'Distribuidora Sur', reason: 'Gaseosas' }),
      movement({ id: 'b', category: 'OTHER_EXPENSE' }),
    ])
    expect(view.getAllByText('Registrado al cierre')).toHaveLength(1)
    expect(view.getByText('Distribuidora Sur · Gaseosas')).toBeTruthy()
  })

  it('"Anular" shows on voidable movements only: not on a voided one, not on the closing withdrawal, never with canVoid off', async () => {
    const list = [
      movement({ id: 'ok', category: 'STORE_EXPENSE' }),
      movement({ id: 'income', type: 'INCOME', category: 'CHANGE_FUND' }),
      movement({ id: 'voided', category: 'OTHER_EXPENSE', voidedAt: new Date() }),
      movement({ id: 'withdrawal', category: 'CLOSING_WITHDRAWAL' }),
    ]
    const { view } = await renderList(list)
    expect(view.getByRole('button', { name: `Anular ${tCategory.STORE_EXPENSE}` })).toBeTruthy()
    expect(view.getByRole('button', { name: `Anular ${tCategory.CHANGE_FUND}` })).toBeTruthy()
    expect(view.queryByRole('button', { name: `Anular ${tCategory.OTHER_EXPENSE}` })).toBeNull()
    expect(view.queryByRole('button', { name: `Anular ${tCategory.CLOSING_WITHDRAWAL}` })).toBeNull()
    expect(view.getByText(`+ ${money(1000)}`)).toBeTruthy()
    cleanup()

    const off = await renderList(list, false)
    expect(off.view.queryAllByRole('button', { name: /^Anular/ })).toHaveLength(0)
  })

  it('"Anular" asks for a reason and voids with it; the caller reloads', async () => {
    const { view, onVoided } = await renderList([movement()])
    fireEvent.click(view.getByRole('button', { name: `Anular ${tCategory.STORE_EXPENSE}` }))
    await waitFor(() => expect(view.getByText(messages.store.cashRegisters.voidMovementDialog.title)).toBeTruthy())

    fireEvent.click(view.getByRole('button', { name: messages.store.cashRegisters.voidMovementDialog.submit }))
    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())
    expect(voidCashMovementAction).not.toHaveBeenCalled()

    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Duplicado' } })
    // The global Form keeps the submit disabled while a field has an error: wait for it to clear
    await waitFor(() => expect(view.queryByText(messages.errors.required)).toBeNull())
    fireEvent.click(view.getByRole('button', { name: messages.store.cashRegisters.voidMovementDialog.submit }))
    await waitFor(() => expect(voidCashMovementAction).toHaveBeenCalledTimes(1))
    expect(voidCashMovementAction.mock.calls[0][0]).toEqual({ movementId: 'm1', reason: 'Duplicado' })
    await waitFor(() => expect(onVoided).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(view.queryByText(messages.store.cashRegisters.voidMovementDialog.title)).toBeNull())
  })
})

describe('VoidCashMovementDialog: server errors', () => {
  async function submitWith(message: string) {
    voidImpl = async () => ({ hasError: true, message, payload: null })
    const { VoidCashMovementDialog } = await import('@/features/cash-registers/components/void-cash-movement-dialog')
    const onOpenChange = mock((open: boolean) => { void open })
    const onDone = mock(() => {})
    const view = render(<VoidCashMovementDialog movement={movement()} onOpenChange={onOpenChange} onDone={onDone} />)
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Duplicado' } })
    fireEvent.click(view.getByRole('button', { name: messages.store.cashRegisters.voidMovementDialog.submit }))
    await waitFor(() => expect(voidCashMovementAction).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    return { onOpenChange, onDone }
  }

  for (const message of [
    CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED,
    CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN,
    CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
    CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND,
  ]) {
    it(`${message}: reloads and closes`, async () => {
      const { onOpenChange, onDone } = await submitWith(message)
      expect(onDone).toHaveBeenCalledTimes(1)
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  }

  it('another error (MOVEMENT_NOT_VOIDABLE): neither reloads nor closes', async () => {
    const { onOpenChange, onDone } = await submitWith(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_VOIDABLE)
    expect(onDone).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})

describe('PosCashShiftPanel', () => {
  async function renderPanel(data: GetMyCashShiftResult) {
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { PosCashShiftDialogsProvider } = await import('@/features/cash-registers/context/pos-cash-shift-dialogs-context')
    const { usePosCashShiftDialogs } = await import('@/features/cash-registers/hooks/use-pos-cash-shift-dialogs')
    const { PosCashShiftPanel } = await import('@/features/cash-registers/components/pos/pos-cash-shift-panel')
    const dialogs: { current: PosCashShiftDialogsContextValue | null } = { current: null }
    function Probe({ onValue }: { onValue: (value: PosCashShiftDialogsContextValue) => void }) {
      onValue(usePosCashShiftDialogs())
      return null
    }
    const value = ctxValue(data)
    const view = render(
      <PosCashShiftContext.Provider value={value}>
        <PosCashShiftDialogsProvider>
          <Probe onValue={(value) => { dialogs.current = value }} />
          <PosCashShiftPanel />
        </PosCashShiftDialogsProvider>
      </PosCashShiftContext.Provider>,
    )
    act(() => { dialogs.current?.setPanelOpen(true) })
    await waitFor(() => expect(view.getByText(tPanel.salesCount)).toBeTruthy())
    return { view, dialogs, value }
  }

  it('a blind cashier (no expected nor movementsTotal sent): no totals, the movements with their own amount', async () => {
    const { view, value } = await renderPanel(answer())
    expect(view.queryByText(tPanel.expectedCash)).toBeNull()
    expect(view.queryByText(tPanel.incomeTotal)).toBeNull()
    expect(view.queryByText(tPanel.expenseTotal)).toBeNull()
    expect(view.getByText(`− ${money(1000)}`)).toBeTruthy()
    // Opening reloads the shift
    expect(value.refresh).toHaveBeenCalled()
  })

  it('with the sums sent (owner, supervisor or no blind close): expected and totals', async () => {
    const shift: VisibleCashShiftSummary = {
      ...SHIFT,
      expected: { cash: 4321, otherMethods: [] },
      movementsTotal: { income: 5000, expense: 1000 },
    }
    const { view } = await renderPanel(answer({ shift }))
    expect(view.getByText(tPanel.expectedCash)).toBeTruthy()
    expect(view.getByText(money(4321))).toBeTruthy()
    expect(view.getByText(tPanel.incomeTotal)).toBeTruthy()
    expect(view.getByText(money(5000))).toBeTruthy()
  })

  it('"Ingreso/Egreso" and "Anular" only with "Registrar movimientos"; "Cerrar caja" always', async () => {
    const withPermission = await renderPanel(answer())
    expect(withPermission.view.getByRole('button', { name: tPanel.income })).toBeTruthy()
    expect(withPermission.view.getByRole('button', { name: tPanel.expense })).toBeTruthy()
    expect(withPermission.view.getByRole('button', { name: `Anular ${tCategory.STORE_EXPENSE}` })).toBeTruthy()
    cleanup()

    const without = await renderPanel(answer({ canRecordMovements: false }))
    expect(without.view.queryByRole('button', { name: tPanel.income })).toBeNull()
    expect(without.view.queryByRole('button', { name: tPanel.expense })).toBeNull()
    expect(without.view.queryByRole('button', { name: `Anular ${tCategory.STORE_EXPENSE}` })).toBeNull()
    expect(without.view.getByRole('button', { name: tPanel.closeRegister })).toBeTruthy()
  })

  it('"Cerrar caja" closes the panel and opens the close dialog', async () => {
    const { view, dialogs } = await renderPanel(answer())
    fireEvent.click(view.getByRole('button', { name: tPanel.closeRegister }))
    await waitFor(() => expect(dialogs.current?.isCloseDialogOpen).toBe(true))
    expect(dialogs.current?.isPanelOpen).toBe(false)
  })

  it('"Egreso" closes the panel and opens the movement dialog with that type', async () => {
    const { view, dialogs } = await renderPanel(answer())
    fireEvent.click(view.getByRole('button', { name: tPanel.expense }))
    await waitFor(() => expect(dialogs.current?.movementDialogType).toBe('EXPENSE'))
    expect(dialogs.current?.isPanelOpen).toBe(false)
  })

  it('without a shift: says so, no actions', async () => {
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { PosCashShiftDialogsContext } = await import('@/features/cash-registers/context/pos-cash-shift-dialogs-context')
    const { PosCashShiftPanel } = await import('@/features/cash-registers/components/pos/pos-cash-shift-panel')
    const dialogs: PosCashShiftDialogsContextValue = {
      isPanelOpen: true,
      setPanelOpen: () => {},
      isCloseDialogOpen: false,
      openCloseDialog: () => {},
      closeCloseDialog: () => {},
      movementDialogType: null,
      openMovementDialog: () => {},
      closeMovementDialog: () => {},
      supplierPaymentToPay: null,
      openPaySupplierPaymentDialog: () => {},
      closePaySupplierPaymentDialog: () => {},
    }
    const view = render(
      <PosCashShiftContext.Provider value={ctxValue(answer({ shift: null }))}>
        <PosCashShiftDialogsContext.Provider value={dialogs}>
          <PosCashShiftPanel />
        </PosCashShiftDialogsContext.Provider>
      </PosCashShiftContext.Provider>,
    )
    expect(view.getByText(tPanel.noShift)).toBeTruthy()
    expect(view.queryByRole('button', { name: tPanel.closeRegister })).toBeNull()
  })
})

describe('PosCashShiftBar and the panel', () => {
  async function renderBar(withProvider: boolean) {
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { PosCashShiftDialogsProvider } = await import('@/features/cash-registers/context/pos-cash-shift-dialogs-context')
    const { usePosCashShiftDialogs } = await import('@/features/cash-registers/hooks/use-pos-cash-shift-dialogs')
    const { PosCashShiftBar } = await import('@/features/cash-registers/components/pos/pos-cash-shift-bar')
    const dialogs: { current: PosCashShiftDialogsContextValue | null } = { current: null }
    function Probe({ onValue }: { onValue: (value: PosCashShiftDialogsContextValue) => void }) {
      onValue(usePosCashShiftDialogs())
      return null
    }
    const inner: ReactElement = (
      <>
        <PosCashShiftBar />
        <Probe onValue={(value) => { dialogs.current = value }} />
      </>
    )
    const view = render(
      <PosCashShiftContext.Provider value={ctxValue(answer())}>
        {withProvider ? <PosCashShiftDialogsProvider>{inner}</PosCashShiftDialogsProvider> : inner}
      </PosCashShiftContext.Provider>,
    )
    return { view, dialogs }
  }

  it('with a shift, a click on the badge opens the panel', async () => {
    const { view, dialogs } = await renderBar(true)
    expect(dialogs.current?.isPanelOpen).toBe(false)
    fireEvent.click(view.getByRole('button', { name: 'Ver el turno de Caja principal' }))
    await waitFor(() => expect(dialogs.current?.isPanelOpen).toBe(true))
  })

  it('outside PosCashShiftDialogsProvider the click does nothing and does not fail', async () => {
    const { view, dialogs } = await renderBar(false)
    fireEvent.click(view.getByRole('button', { name: 'Ver el turno de Caja principal' }))
    expect(dialogs.current?.isPanelOpen).toBe(false)
  })
})
