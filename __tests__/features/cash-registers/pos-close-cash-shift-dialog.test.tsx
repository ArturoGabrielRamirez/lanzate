/**
 * Close Cash Shift Dialog Tests (cash registers stage 10, spec §4.5, §6.1, Q1)
 *
 * The POS close in steps (`CloseCashShiftDialog` + `useCloseCashShift`):
 * - blind close of a cashier: step 2 without the expected, the live
 *   difference or "Esperado: …" under the declared methods; the verified MP
 *   says "verificado por MP" without an amount; going to step 3 reveals once
 *   per advance, with the count of that moment, and step 3 shows what the
 *   server returned;
 * - no blind close, and the owner or a supervisor under a blind close: the
 *   expected live and never a reveal;
 * - the reason by tolerance (0, exact, equal to the tolerance) and the
 *   server's CLOSE_REASON_REQUIRED;
 * - the withdrawal: above the count is blocked, what stays is recalculated,
 *   and the server's WITHDRAWAL_EXCEEDS_COUNT shows on the field;
 * - what the close sends: never the verified MP, never an empty amount;
 * - SHIFT_NOT_OPEN, REVEAL_REQUIRED, the step 5 snapshot, the typed amount
 *   of the unverified MP surviving a back-and-forth, and step 1 kept out of
 *   the close's <form>;
 * - a field with an error (the schema's or the server's) re-checks itself
 *   when its value changes, and the <form> is `noValidate`: the error goes
 *   away on correcting and the next press goes out (stage-10-tests-2 #1).
 *
 * The dialog reads `PosCashShiftContext`; the tests provide its value directly.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { StrictMode, type ReactElement } from 'react'

import { render } from '@/__tests__/helpers/render-with-intl'
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import { closeCashShiftFormSchema } from '@/features/cash-registers/schemas/close-cash-shift.schema'
import type {
  CashShiftMovementRow,
  CloseCashShiftResult,
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  RevealCashShiftCloseResult,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { formatCurrency } from '@/features/global/utils/format-currency'
import messages from '@/messages/es.json'


// The first render of each block also pays the dynamic imports: slow when the runner is busy
setDefaultTimeout(30000)

type RevealImpl = (input: { shiftId: string; countedCash: number | null }) => Promise<ServerResponse<RevealCashShiftCloseResult>>
type CloseImpl = (input: Record<string, unknown>) => Promise<ServerResponse<CloseCashShiftResult>>

let revealImpl: RevealImpl = async () => ({ hasError: false, message: '', payload: { expectedCash: 1000, difference: 0 } })
const revealCashShiftCloseAction = mock((input: { shiftId: string; countedCash: number | null }) => revealImpl(input))
mock.module('@/features/cash-registers/actions/reveal-cash-shift-close.action', () => ({ revealCashShiftCloseAction }))

const CLOSED: CloseCashShiftResult = {
  shiftId: 'shift-1',
  closingExpectedCash: 1000,
  closingCountedCash: 1000,
  closingDifference: 0,
  closingWithdrawal: 400,
  leftInRegister: 600,
}
let closeImpl: CloseImpl = async () => ({ hasError: false, message: 'success.cashRegisters.shiftClosed', payload: CLOSED })
const closeCashShiftAction = mock((input: Record<string, unknown>) => closeImpl(input))
mock.module('@/features/cash-registers/actions/close-cash-shift.action', () => ({ closeCashShiftAction }))

const createCashMovementAction = mock(async (): Promise<ServerResponse<CashShiftMovementRow>> => ({
  hasError: false,
  message: 'success.cashRegisters.movementCreated',
  payload: null,
}))
mock.module('@/features/cash-registers/actions/create-cash-movement.action', () => ({ createCashMovementAction }))
mock.module('@/features/cash-registers/actions/list-cash-supplier-names.action', () => ({
  listCashSupplierNamesAction: async () => ({ hasError: false, message: '', payload: [] }),
}))

mock.module('sonner', () => ({ toast: { error: () => {}, success: () => {}, warning: () => {} } }))

/** formatCurrency with its non-breaking space collapsed, as Testing Library's text matcher reads it. */
const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ')
const t = messages.store.cashRegisters.closeShiftDialog

const BASE_SHIFT: VisibleCashShiftSummary = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 2,
  movements: [],
  pendingSupplierPayments: [],
}

/** What whoever sees the expected gets: the cash and each other method with its expected. */
const SEEN_SHIFT: VisibleCashShiftSummary = {
  ...BASE_SHIFT,
  expected: {
    cash: 1000,
    otherMethods: [
      { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false, expected: 500 },
      { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, expected: 300 },
      { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: false, expected: 200 },
    ],
  },
  collectedByMethod: [],
  movementsTotal: { income: 0, expense: 0 },
}

/** What a blind cashier gets (`applyBlindVisibility`): the methods, no amounts. */
const BLIND_SHIFT: VisibleCashShiftSummary = {
  ...BASE_SHIFT,
  paidMethods: [
    { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false },
    { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true },
    { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: false },
  ],
}

function answer(overrides: Partial<GetMyCashShiftResult> = {}, closeTolerance = 0, blindClose = false): GetMyCashShiftResult {
  return {
    settings: { mode: 'OPTIONAL', blindClose, closeTolerance },
    shift: SEEN_SHIFT,
    canOperate: true,
    canRecordMovements: true,
    isSupervisor: false,
    isOwner: false,
    ...overrides,
  }
}

const blindCashier = (closeTolerance = 0) => answer({ shift: BLIND_SHIFT }, closeTolerance, true)
const seeing = (closeTolerance = 0) => answer({}, closeTolerance, false)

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

async function renderClose(value: PosCashShiftContextValue) {
  const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
  const { CloseCashShiftDialog } = await import('@/features/cash-registers/components/pos/close-cash-shift-dialog')
  const onOpenChange = mock((open: boolean) => { void open })
  const ui = (ctx: PosCashShiftContextValue): ReactElement => (
    <PosCashShiftContext.Provider value={ctx}>
      <CloseCashShiftDialog storeId="store-1" onOpenChange={onOpenChange} />
    </PosCashShiftContext.Provider>
  )
  const view = render(ui(value))
  return { view, onOpenChange, rerender: (ctx: PosCashShiftContextValue) => view.rerender(ui(ctx)) }
}

type View = Awaited<ReturnType<typeof renderClose>>['view']

/** Types into a react-aria number field and commits it (blur), as the cashier does. */
function typeNumber(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
}

/**
 * Clicks a footer button once it is enabled: a step renders while the
 * previous transition still reports pending, and a disabled button ignores the click.
 */
async function press(view: View, name: string) {
  const button = await waitFor(() => {
    const found = view.getByRole('button', { name }) as HTMLButtonElement
    expect(found.disabled).toBe(false)
    return found
  })
  fireEvent.click(button)
}

async function toCount(view: View) {
  await press(view, t.checklist.confirm)
  await waitFor(() => expect(view.getByText(/Paso 2 de 5/)).toBeTruthy())
}

function countedInput(view: View): HTMLInputElement {
  return view.getByLabelText(/Efectivo contado/) as HTMLInputElement
}

async function toResult(view: View, buttonName: string) {
  await press(view, buttonName)
  await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy())
}

async function toWithdrawal(view: View) {
  await press(view, t.next)
  await waitFor(() => expect(view.getByText(/Paso 4 de 5/)).toBeTruthy())
}

beforeEach(() => {
  revealCashShiftCloseAction.mockClear()
  closeCashShiftAction.mockClear()
  createCashMovementAction.mockClear()
  revealImpl = async (input) => ({
    hasError: false,
    message: '',
    payload: { expectedCash: 1000, difference: (input.countedCash ?? 0) - 1000 },
  })
  closeImpl = async () => ({ hasError: false, message: 'success.cashRegisters.shiftClosed', payload: CLOSED })
})

afterEach(cleanup)

describe('CloseCashShiftDialog: blind close of a cashier', () => {
  it('step 2 shows no expected, no live difference and no "Esperado: …"; the verified MP has no amount', async () => {
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)

    expect(view.getByText(t.count.blindHint)).toBeTruthy()
    expect(view.queryByText(/Debería haber/)).toBeNull()

    typeNumber(countedInput(view), '900')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(view.queryByText(/Diferencia:/)).toBeNull()
    expect(view.queryByText(t.count.differenceNone)).toBeNull()

    // Declared methods are offered (Horacio's decision (b)), without any expected
    expect(view.getByLabelText(/Tarjeta/)).toBeTruthy()
    expect(view.getByLabelText(/MercadoPago \(sin verificar\)/)).toBeTruthy()
    expect(view.queryByText(/Esperado:/)).toBeNull()
    expect(view.getByText(t.count.mpVerifiedBlind)).toBeTruthy()
    expect(view.queryByText(/verificado por MP:/)).toBeNull()
    // The button says it reveals
    expect(view.getByRole('button', { name: t.count.reveal })).toBeTruthy()
  })

  it('going to step 3 reveals once with the count, and step 3 shows the expected the server returned', async () => {
    revealImpl = async () => ({ hasError: false, message: '', payload: { expectedCash: 1234, difference: -334 } })
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.count.reveal)

    expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(1)
    expect(revealCashShiftCloseAction.mock.calls[0][0]).toEqual({ shiftId: 'shift-1', countedCash: 900 })
    expect(view.getByText(money(1234))).toBeTruthy()
    // The difference uses the count on screen: 900 − 1234
    expect(view.getByText(money(-334))).toBeTruthy()
  })

  it('back to step 2 still hides the expected; advancing again reveals again and the difference uses the new count', async () => {
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.count.reveal)
    expect(view.getByText(money(-100))).toBeTruthy()

    await press(view, t.back)
    await waitFor(() => expect(view.getByText(/Paso 2 de 5/)).toBeTruthy())
    expect(view.queryByText(/Debería haber/)).toBeNull()
    expect(view.queryByText(/Diferencia:/)).toBeNull()

    typeNumber(countedInput(view), '1000')
    await toResult(view, t.count.reveal)

    expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(2)
    expect(revealCashShiftCloseAction.mock.calls[1][0]).toEqual({ shiftId: 'shift-1', countedCash: 1000 })
    expect(view.getByText(t.result.exact)).toBeTruthy()
  })

  it('a failed reveal keeps step 2 and does not advance', async () => {
    revealImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.BUSY, payload: null })
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await press(view, t.count.reveal)

    await waitFor(() => expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(view.getByText(/Paso 2 de 5/)).toBeTruthy()
  })

  it('without a count it neither reveals nor advances', async () => {
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)
    await press(view, t.count.reveal)

    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())
    expect(revealCashShiftCloseAction).not.toHaveBeenCalled()
    expect(view.getByText(/Paso 2 de 5/)).toBeTruthy()
  })

  it('after the "required" error, counting and pressing again does reveal (the error does not stay stuck on the field)', async () => {
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)
    await press(view, t.count.reveal)
    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())

    typeNumber(countedInput(view), '900')
    // The error goes away by itself, and changing the value never reveals
    await waitFor(() => expect(view.queryAllByText(messages.errors.required).length).toBe(0))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(revealCashShiftCloseAction).not.toHaveBeenCalled()
    expect(view.getByText(/Paso 2 de 5/)).toBeTruthy()
    expect(countedInput(view).closest('form')?.checkValidity()).toBe(true)

    await press(view, t.count.reveal)
    await waitFor(() => expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy())
  })
})

describe('CloseCashShiftDialog: whoever sees the expected (Q1)', () => {
  async function expectLiveWithoutReveal(data: GetMyCashShiftResult) {
    const { view } = await renderClose(ctxValue(data))
    await toCount(view)

    expect(view.getByText(`Debería haber ${money(1000)} en efectivo.`)).toBeTruthy()
    typeNumber(countedInput(view), '900')
    await waitFor(() => expect(view.getByText(`Diferencia: ${money(-100)}`)).toBeTruthy())
    // Each declared method with its expected; the verified MP with its amount
    expect(view.getByText(`Esperado: ${money(500)}`)).toBeTruthy()
    expect(view.getByText(`verificado por MP: ${money(300)}`)).toBeTruthy()

    await toResult(view, t.next)
    expect(revealCashShiftCloseAction).not.toHaveBeenCalled()
    expect(view.getByText(money(1000))).toBeTruthy()
    cleanup()
  }

  it('no blind close: the expected and the difference live, no reveal', async () => {
    await expectLiveWithoutReveal(seeing())
  })

  it('a supervisor in their own shift under a blind close: the expected live, no reveal', async () => {
    await expectLiveWithoutReveal(answer({ isSupervisor: true }, 0, true))
  })

  it('the owner under a blind close: the expected live, no reveal', async () => {
    await expectLiveWithoutReveal(answer({ isSupervisor: true, isOwner: true }, 0, true))
  })

  it('a count that matches says "Da exacto."', async () => {
    const { view } = await renderClose(ctxValue(seeing()))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    await waitFor(() => expect(view.getByText(t.count.differenceNone)).toBeTruthy())
  })
})

describe('CloseCashShiftDialog: the reason by tolerance', () => {
  it('tolerance 0 and $100 short: asks for a reason and does not advance without it', async () => {
    const { view } = await renderClose(ctxValue(seeing(0)))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.next)

    expect(view.getByLabelText(/Motivo de la diferencia/)).toBeTruthy()
    await press(view, t.next)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.closeReasonRequired)).toBeTruthy())
    expect(view.getByText(/Paso 3 de 5/)).toBeTruthy()

    fireEvent.change(view.getByLabelText(/Motivo de la diferencia/), { target: { value: 'Di mal un vuelto' } })
    await toWithdrawal(view)
  })

  it('an exact register asks for nothing and advances', async () => {
    const { view } = await renderClose(ctxValue(seeing(0)))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    await toResult(view, t.next)

    expect(view.getByText(t.result.exact)).toBeTruthy()
    expect(view.queryByLabelText(/Motivo de la diferencia/)).toBeNull()
    await toWithdrawal(view)
  })

  it('a difference equal to the tolerance asks for nothing', async () => {
    const { view } = await renderClose(ctxValue(seeing(500)))
    await toCount(view)
    typeNumber(countedInput(view), '500')
    await toResult(view, t.next)

    expect(view.getByText(t.result.withinTolerance)).toBeTruthy()
    expect(view.queryByLabelText(/Motivo de la diferencia/)).toBeNull()
    await toWithdrawal(view)
  })

  it('a blind cashier past the tolerance is asked for the reason after the reveal', async () => {
    const { view } = await renderClose(ctxValue(blindCashier(50)))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.count.reveal)

    expect(view.getByLabelText(/Motivo de la diferencia/)).toBeTruthy()
  })

  it('the server\'s CLOSE_REASON_REQUIRED (the expected moved) goes back to step 3 with the error on the field, then sends the reason', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED, payload: null })
    const value = ctxValue(seeing(1000))
    const { view } = await renderClose(value)
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.next)
    expect(view.queryByLabelText(/Motivo de la diferencia/)).toBeNull()
    await toWithdrawal(view)
    const refreshesBefore = (value.refresh as ReturnType<typeof mock>).mock.calls.length

    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy())
    expect(view.getByLabelText(/Motivo de la diferencia/)).toBeTruthy()
    expect(view.getByText(messages.errors.cashRegisters.closeReasonRequired)).toBeTruthy()
    // Whoever sees the expected reloads it (no reveal)
    expect((value.refresh as ReturnType<typeof mock>).mock.calls.length).toBeGreaterThan(refreshesBefore)
    expect(revealCashShiftCloseAction).not.toHaveBeenCalled()

    closeImpl = async () => ({ hasError: false, message: '', payload: CLOSED })
    fireEvent.change(view.getByLabelText(/Motivo de la diferencia/), { target: { value: 'Faltante' } })
    await toWithdrawal(view)
    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(2))
    expect(closeCashShiftAction.mock.calls[1][0]).toMatchObject({ differenceReason: 'Faltante' })
  })

  it('a blind cashier\'s CLOSE_REASON_REQUIRED reveals again to read the new expected', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED, payload: null })
    const { view } = await renderClose(ctxValue(blindCashier(1000)))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.count.reveal)
    await toWithdrawal(view)

    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy())
    expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(2)
    expect(view.getByLabelText(/Motivo de la diferencia/)).toBeTruthy()
  })

  it('after CLOSE_REASON_REQUIRED, typing the reason clears the error by itself and never reveals nor advances', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED, payload: null })
    const { view } = await renderClose(ctxValue(blindCashier(1000)))
    await toCount(view)
    typeNumber(countedInput(view), '900')
    await toResult(view, t.count.reveal)
    await toWithdrawal(view)
    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.closeReasonRequired)).toBeTruthy())
    expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(2)

    fireEvent.change(view.getByLabelText(/Motivo de la diferencia/), { target: { value: 'Faltante' } })
    await waitFor(() => expect(view.queryAllByText(messages.errors.cashRegisters.closeReasonRequired).length).toBe(0))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(2)
    expect(closeCashShiftAction).toHaveBeenCalledTimes(1)
    expect(view.getByText(/Paso 3 de 5/)).toBeTruthy()
  })
})

describe('CloseCashShiftDialog: the withdrawal', () => {
  async function atWithdrawal() {
    const { view, onOpenChange } = await renderClose(ctxValue(seeing()))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    await toResult(view, t.next)
    await toWithdrawal(view)
    return { view, onOpenChange, input: view.getByLabelText(/Cuánto retirás/) as HTMLInputElement }
  }

  it('starts at 0 with everything left in the register, and recalculates what stays', async () => {
    const { view, input } = await atWithdrawal()
    expect(view.getByText(`Contaste ${money(1000)}.`)).toBeTruthy()
    expect(view.getByText(`Quedan en la caja ${money(1000)}.`)).toBeTruthy()

    typeNumber(input, '400')
    await waitFor(() => expect(view.getByText(`Quedan en la caja ${money(600)}.`)).toBeTruthy())
  })

  it('above the count it is blocked in the form: says so and never reaches the server', async () => {
    const { view, input } = await atWithdrawal()
    // Typed, still in the field (no blur): the warning shows while typing
    fireEvent.input(input, { target: { value: '1500' } })
    await waitFor(() => expect(view.getByText(t.withdrawal.exceedsCount)).toBeTruthy())

    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy())
    expect(closeCashShiftAction).not.toHaveBeenCalled()
  })

  it('a committed value above the count stays as typed (no clamp on blur), keeps the error and never reaches the server', async () => {
    const { view, input } = await atWithdrawal()
    typeNumber(input, '1500')

    // After leaving the field the amount is still the one typed, not the count
    await waitFor(() => expect(view.getByText(t.withdrawal.exceedsCount)).toBeTruthy())
    expect(input.value).toBe('1.500')
    expect(view.queryByText(`Quedan en la caja ${money(0)}.`)).toBeNull()

    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy())
    expect(view.getByText(t.withdrawal.exceedsCount)).toBeTruthy()
    expect(view.getByText(/Paso 4 de 5/)).toBeTruthy()
    expect(closeCashShiftAction).not.toHaveBeenCalled()
  })

  it('after correcting the amount to the count or less, the close goes out with that withdrawal', async () => {
    const { view, input } = await atWithdrawal()
    typeNumber(input, '1500')
    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy())
    expect(closeCashShiftAction).not.toHaveBeenCalled()

    typeNumber(input, '1000')
    await waitFor(() => expect(view.getByText(`Quedan en la caja ${money(0)}.`)).toBeTruthy())
    // The error goes away by itself, before pressing again, and the form is valid for the browser
    await waitFor(() => expect(view.queryAllByText(messages.errors.cashRegisters.withdrawalExceedsCount).length).toBe(0))
    expect(view.queryByText(t.withdrawal.exceedsCount)).toBeNull()
    expect(closeCashShiftAction).not.toHaveBeenCalled()
    expect(input.closest('form')?.checkValidity()).toBe(true)

    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(1))
    expect(closeCashShiftAction.mock.calls[0][0]).toMatchObject({ withdrawal: 1000, countedCash: 1000 })
  })

  it('correcting to a value still above the count keeps the error on screen and never reaches the server', async () => {
    const { view, input } = await atWithdrawal()
    typeNumber(input, '1500')
    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy())

    typeNumber(input, '1200')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(input.value).toBe('1.200')
    expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy()

    await press(view, t.withdrawal.submit)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy()
    expect(view.getByText(/Paso 4 de 5/)).toBeTruthy()
    expect(closeCashShiftAction).not.toHaveBeenCalled()
  })

  it('the server\'s WITHDRAWAL_EXCEEDS_COUNT shows on the field and stays on step 4', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT, payload: null })
    const { view, input } = await atWithdrawal()
    typeNumber(input, '400')
    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy())
    expect(view.getByText(/Paso 4 de 5/)).toBeTruthy()
  })

  it('after the server\'s WITHDRAWAL_EXCEEDS_COUNT, a valid amount clears the error and sending again calls the action', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT, payload: null })
    const { view, input } = await atWithdrawal()
    typeNumber(input, '400')
    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.withdrawalExceedsCount)).toBeTruthy())
    expect(closeCashShiftAction).toHaveBeenCalledTimes(1)

    closeImpl = async () => ({ hasError: false, message: '', payload: CLOSED })
    typeNumber(input, '300')
    await waitFor(() => expect(view.queryAllByText(messages.errors.cashRegisters.withdrawalExceedsCount).length).toBe(0))
    expect(closeCashShiftAction).toHaveBeenCalledTimes(1)

    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(2))
    expect(closeCashShiftAction.mock.calls[1][0]).toMatchObject({ withdrawal: 300 })
    await waitFor(() => expect(view.getByText(/Paso 5 de 5/)).toBeTruthy())
  })
})

describe('CloseCashShiftDialog: what the close sends', () => {
  it('never the verified MP, never an empty amount; a declared method goes with its amount', async () => {
    const { view } = await renderClose(ctxValue(seeing()))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    typeNumber(view.getByLabelText(/Tarjeta/), '480')
    // The unverified MP is left empty
    await toResult(view, t.next)
    await toWithdrawal(view)
    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(1))
    const sent = closeCashShiftAction.mock.calls[0][0] as { declared: unknown[] } & Record<string, unknown>
    expect(sent).toMatchObject({ shiftId: 'shift-1', countedCash: 1000, withdrawal: 0, differenceReason: undefined })
    expect(sent.declared).toEqual([{ method: 'CARD', customKey: undefined, amount: 480 }])
  })

  it('a blind cashier declares too, with the same rule', async () => {
    const { view } = await renderClose(ctxValue(blindCashier()))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    typeNumber(view.getByLabelText(/MercadoPago \(sin verificar\)/), '150')
    await toResult(view, t.count.reveal)
    await toWithdrawal(view)
    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(1))
    const sent = closeCashShiftAction.mock.calls[0][0] as { declared: unknown[] }
    expect(sent.declared).toEqual([{ method: 'MERCADOPAGO', customKey: undefined, amount: 150 }])
  })

  it('the typed unverified MP survives going to step 3 and back, also when it comes before the verified one', async () => {
    const shift: VisibleCashShiftSummary = {
      ...SEEN_SHIFT,
      expected: {
        cash: 1000,
        otherMethods: [
          { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: false, expected: 200 },
          { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, expected: 300 },
        ],
      },
    }
    const { view } = await renderClose(ctxValue(answer({ shift })))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    typeNumber(view.getByLabelText(/MercadoPago \(sin verificar\)/), '300')
    await toResult(view, t.next)

    await press(view, t.back)
    await waitFor(() => expect(view.getByText(/Paso 2 de 5/)).toBeTruthy())
    expect((view.getByLabelText(/MercadoPago \(sin verificar\)/) as HTMLInputElement).value).toContain('300')

    await toResult(view, t.next)
    await toWithdrawal(view)
    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(1))
    expect((closeCashShiftAction.mock.calls[0][0] as { declared: unknown[] }).declared).toEqual([
      { method: 'MERCADOPAGO', customKey: undefined, amount: 300 },
    ])
  })
})

describe('CloseCashShiftDialog: the shift goes away, stale permissions and step 5', () => {
  it('SHIFT_NOT_OPEN at the reveal reloads the shift and closes the dialog', async () => {
    revealImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN, payload: null })
    const value = ctxValue(blindCashier())
    const { view, onOpenChange } = await renderClose(value)
    await toCount(view)
    const refreshesBefore = (value.refresh as ReturnType<typeof mock>).mock.calls.length
    typeNumber(countedInput(view), '900')
    await press(view, t.count.reveal)

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect((value.refresh as ReturnType<typeof mock>).mock.calls.length).toBeGreaterThan(refreshesBefore)
  })

  it('SHIFT_NOT_OPEN at the close reloads the shift and closes the dialog', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN, payload: null })
    const value = ctxValue(seeing())
    const { view, onOpenChange } = await renderClose(value)
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    await toResult(view, t.next)
    await toWithdrawal(view)
    const refreshesBefore = (value.refresh as ReturnType<typeof mock>).mock.calls.length
    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect((value.refresh as ReturnType<typeof mock>).mock.calls.length).toBeGreaterThan(refreshesBefore)
  })

  it('REVEAL_REQUIRED waits for the reload before going back to step 2; with the fresh answer, the next advance reveals', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.REVEAL_REQUIRED, payload: null })
    let finishRefresh: () => void = () => {}
    const refresh = mock(() => new Promise<null>((resolve) => { finishRefresh = () => resolve(null) }))
    const value = ctxValue(seeing(), { refresh })
    const { view, rerender } = await renderClose(value)
    // The mount's own refresh
    finishRefresh()
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    await toResult(view, t.next)
    await toWithdrawal(view)

    await press(view, t.withdrawal.submit)
    await waitFor(() => expect(closeCashShiftAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(refresh.mock.calls.length).toBe(2))
    // Still on step 4 while the reload is on its way
    expect(view.getByText(/Paso 4 de 5/)).toBeTruthy()

    // The fresh answer: the blind close was turned on, this person does not supervise
    rerender(ctxValue(blindCashier(), { refresh }))
    finishRefresh()
    await waitFor(() => expect(view.getByText(/Paso 2 de 5/)).toBeTruthy())

    await toResult(view, t.count.reveal)
    expect(revealCashShiftCloseAction).toHaveBeenCalledTimes(1)
  })

  it('step 5 shows what the server stored, also after the reload leaves the POS without a shift', async () => {
    const value = ctxValue(seeing())
    const { view, rerender } = await renderClose(value)
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    await toResult(view, t.next)
    await toWithdrawal(view)
    typeNumber(view.getByLabelText(/Cuánto retirás/), '400')
    await press(view, t.withdrawal.submit)

    await waitFor(() => expect(view.getByText('Turno cerrado en Caja principal')).toBeTruthy())
    rerender(ctxValue(answer({ shift: null })))

    expect(view.getByText('Turno cerrado en Caja principal')).toBeTruthy()
    expect(view.getByText(/Paso 5 de 5/)).toBeTruthy()
    expect(view.getByText(money(600))).toBeTruthy()
    expect(view.getByText(money(400))).toBeTruthy()
  })

  it('opened without a shift: closes itself and renders nothing', async () => {
    const { view, onOpenChange } = await renderClose(ctxValue(answer({ shift: null })))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(view.queryByText(t.title)).toBeNull()
  })
})

describe('CloseCashShiftDialog: step 1 (checklist)', () => {
  it('lists the movements and the pending supplier payments; "Ingreso/Egreso" only with "Registrar movimientos"', async () => {
    const shift: VisibleCashShiftSummary = {
      ...SEEN_SHIFT,
      movements: [
        { id: 'm1', type: 'EXPENSE', category: 'STORE_EXPENSE', amount: 1000, reason: 'Bolsas', createdAt: new Date(), createdByUserId: 'u1', voidedAt: null },
      ],
      pendingSupplierPayments: [{ id: 'p1', supplierName: 'Distribuidora Sur', assignedAmount: 2500, note: null } as never],
    }
    const { view } = await renderClose(ctxValue(answer({ shift })))
    expect(view.getByText(t.checklist.question)).toBeTruthy()
    expect(view.getByText('Gastos del local')).toBeTruthy()
    expect(view.getByText('Distribuidora Sur')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Ingreso' })).toBeTruthy()
    expect(view.getByRole('button', { name: 'Anular Gastos del local' })).toBeTruthy()
    cleanup()

    const without = await renderClose(ctxValue(answer({ shift, canRecordMovements: false })))
    expect(without.view.queryByRole('button', { name: 'Ingreso' })).toBeNull()
    expect(without.view.queryByRole('button', { name: 'Egreso' })).toBeNull()
    expect(without.view.queryByRole('button', { name: 'Anular Gastos del local' })).toBeNull()
  })

  it('recording a movement from step 1 never advances nor closes (its form is not inside the close\'s form)', async () => {
    const value = ctxValue(seeing())
    const { view } = await renderClose(value)
    fireEvent.click(view.getByRole('button', { name: 'Ingreso' }))
    await waitFor(() => expect(view.getByText(messages.store.cashRegisters.movementDialog.title)).toBeTruthy())

    const select = document.querySelector('select') as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'CHANGE_FUND' } })
    typeNumber(view.getByLabelText(/^Monto/), '5000')
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Cambio' } })
    fireEvent.click(view.getByRole('button', { name: messages.store.cashRegisters.movementDialog.submit }))

    await waitFor(() => expect(createCashMovementAction).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(revealCashShiftCloseAction).not.toHaveBeenCalled()
    expect(closeCashShiftAction).not.toHaveBeenCalled()
    expect(view.getByText(/Paso 1 de 5/)).toBeTruthy()
  })

  it('control: in step 2 the close\'s own submit does advance', async () => {
    const { view } = await renderClose(ctxValue(seeing()))
    await toCount(view)
    typeNumber(countedInput(view), '1000')
    fireEvent.submit(countedInput(view).closest('form') as HTMLFormElement)
    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy())
  })
})

describe('CloseCashShiftDialog: the re-check on change subscribes once per mount', () => {
  /**
   * `trigger(field)` runs the resolver, which calls the form schema's
   * `validate` once. Counting those calls after a single change tells how
   * many subscriptions answered it: a leaked one (no cleanup on unmount, or
   * StrictMode's mount → unmount → mount) would make it 2.
   */
  async function validationsOnOneChange(view: View) {
    await toCount(view)
    await press(view, t.next)
    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())

    const original = closeCashShiftFormSchema.validate
    let calls = 0
    closeCashShiftFormSchema.validate = function (this: typeof closeCashShiftFormSchema, ...args: Parameters<typeof original>) {
      calls += 1
      return original.apply(this, args)
    } as typeof original
    try {
      // Only the typing change, no blur (the blur's commit is a second change)
      fireEvent.input(countedInput(view), { target: { value: '900' } })
      await waitFor(() => expect(view.queryAllByText(messages.errors.required).length).toBe(0))
      await new Promise((resolve) => setTimeout(resolve, 20))
      return calls
    } finally {
      closeCashShiftFormSchema.validate = original
    }
  }

  it('closing and opening the dialog again re-checks once per change', async () => {
    const first = await renderClose(ctxValue(seeing()))
    expect(await validationsOnOneChange(first.view)).toBe(1)
    first.view.unmount()
    cleanup()

    const second = await renderClose(ctxValue(seeing()))
    expect(await validationsOnOneChange(second.view)).toBe(1)
  })

  it('under StrictMode (effects mounted twice) it still re-checks once per change', async () => {
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { CloseCashShiftDialog } = await import('@/features/cash-registers/components/pos/close-cash-shift-dialog')
    const view = render(
      <StrictMode>
        <PosCashShiftContext.Provider value={ctxValue(seeing())}>
          <CloseCashShiftDialog storeId="store-1" onOpenChange={() => {}} />
        </PosCashShiftContext.Provider>
      </StrictMode>,
    )
    expect(await validationsOnOneChange(view)).toBe(1)
  })
})
