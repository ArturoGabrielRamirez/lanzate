/**
 * Order detail: payments with cash registers (cash registers stage 11, spec
 * §4.9, §6.2)
 *
 * - AddPaymentDialog / isCounterCashBlocked (P3 (b)): in "Obligatorio" an
 *   employee without a shift gets no "Efectivo", the explanation, and the first
 *   method left as the default; "Opcional", the owner, or an employee with a
 *   shift keep "Efectivo" (default "Efectivo", as before).
 * - PaymentActions (R6): someone else's open shift hides "Cambiar método" and
 *   "Anular" unless supervising; the viewer's own open shift shows them; a
 *   closed or CONFLICT shift only for a supervisor, whose "Anular" opens the
 *   reason dialog (empty reason not sent, `reason` sent when typed); a payment
 *   without a shift keeps the plain confirmation, without `reason`. Each button
 *   still needs its own permission.
 * - ChangePaymentMethodDialog: with a closed shift, the adjustment warning, a
 *   mandatory reason and `reason` in the input; without one, no reason field
 *   and no `reason` key.
 * - The payment's cash line: hidden in "Sin cajas" (also when the payment has a
 *   shift); in "Opcional" "Caja principal · turno de Ana" or "Sin caja", only
 *   on a CAPTURED payment (none on PENDING, AUTHORIZED, FAILED, CANCELLED); an
 *   anonymized cashier shows only the register. Also through
 *   OrderDetailPaymentsList, which passes the context and `cashBlocked`.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants'
import type { OrderDetailCashContext, OrderDetailPaymentShift, Payment } from '@/features/sales/types/order-detail.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import messages from '@/messages/es.json'

// The first render of each block also pays the dynamic imports: slow when the runner is busy
setDefaultTimeout(30000)

// ── Server actions (mocked: each would need a request and a database) ──

const ok = (): ServerResponse<null> => ({ hasError: false, message: '', payload: null })

const addOrderPaymentAction = mock(async (input: Record<string, unknown>) => { void input; return ok() })
mock.module('@/features/sales/actions/add-order-payment.action', () => ({ addOrderPaymentAction }))

const voidOrderPaymentAction = mock(async (input: Record<string, unknown>) => { void input; return ok() })
mock.module('@/features/sales/actions/void-order-payment.action', () => ({ voidOrderPaymentAction }))

const changeOrderPaymentMethodAction = mock(async (input: Record<string, unknown>) => { void input; return ok() })
mock.module('@/features/sales/actions/change-order-payment-method.action', () => ({ changeOrderPaymentMethodAction }))

const verifyOrderMpPaymentAction = mock(async () => ok())
mock.module('@/features/sales/actions/verify-order-mp-payment.action', () => ({ verifyOrderMpPaymentAction }))

// The global Form reports through toast.promise: settle it so onSuccess runs
mock.module('sonner', () => ({
  toast: {
    error: () => {},
    success: () => {},
    warning: () => {},
    loading: () => 'toast',
    promise: (promise: Promise<unknown>, options: { success?: (value: unknown) => unknown; error?: (error: unknown) => unknown }) => {
      promise.then((value) => options.success?.(value)).catch((error) => options.error?.(error))
    },
  },
}))

const tCash = messages.orders.detail.cash
const tActions = messages.orders.detail.actions
const tMethod = messages.orders.paymentMethod

const OPENED_AT = '2026-11-10T12:12:00.000Z'

function paymentShift(overrides: Partial<OrderDetailPaymentShift> = {}): OrderDetailPaymentShift {
  return { status: 'OPEN', registerName: 'Caja principal', cashierName: 'Ana', openedAt: OPENED_AT, isViewerShift: false, ...overrides }
}

function cashContext(overrides: Partial<OrderDetailCashContext> = {}): OrderDetailCashContext {
  return { mode: 'OPTIONAL', openShift: null, paymentShifts: {}, isOwner: false, isSupervisor: false, ...overrides }
}

function payment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'pay-1',
    orderId: 'order-1',
    method: 'CASH',
    provider: null,
    customKey: null,
    methodLabel: null,
    status: 'CAPTURED',
    amount: 1000,
    surchargeAmount: 0,
    currency: 'ARS',
    paidAt: new Date('2026-11-10T13:00:00.000Z'),
    metadata: null,
    mpPaymentId: null,
    mpMerchantOrderId: null,
    mpPreferenceId: null,
    mpExternalReference: null,
    mpStatus: null,
    mpStatusDetail: null,
    cashShiftId: null,
    createdAt: new Date('2026-11-10T13:00:00.000Z'),
    updatedAt: new Date('2026-11-10T13:00:00.000Z'),
    refunds: [],
    ...overrides,
  } as Payment
}

function branchMethod(method: BranchPaymentMethodRow['method'], overrides: Partial<BranchPaymentMethodRow> = {}): BranchPaymentMethodRow {
  return { id: `bpm-${method}`, method, customKey: null, label: null, isEnabled: true, surchargeType: 'NONE', surchargeValue: 0, ...overrides } as BranchPaymentMethodRow
}

/** The options of the hidden native select Radix renders inside a form. */
function nativeOptionValues(): string[] {
  const select = document.querySelector('select')
  return select ? Array.from(select.querySelectorAll('option')).map((option) => option.value).filter(Boolean) : []
}

beforeEach(() => {
  addOrderPaymentAction.mockClear()
  voidOrderPaymentAction.mockClear()
  changeOrderPaymentMethodAction.mockClear()
})

afterEach(cleanup)

describe('AddPaymentDialog + isCounterCashBlocked', () => {
  const METHODS = [branchMethod('CASH'), branchMethod('CARD'), branchMethod('TRANSFER')]

  async function renderDialog(context: OrderDetailCashContext, methods: BranchPaymentMethodRow[] = METHODS) {
    const { AddPaymentDialog } = await import('@/features/sales/components/order-detail/add-payment-dialog')
    const { isCounterCashBlocked } = await import('@/features/sales/utils/order-detail-cash')
    return render(
      <AddPaymentDialog
        orderId="order-1"
        total={1000}
        paidTotal={0}
        currency="ARS"
        open
        onOpenChange={() => {}}
        branchPaymentMethods={methods}
        cashBlocked={isCounterCashBlocked(context)}
      />,
    )
  }

  async function submitted() {
    fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement)
    await waitFor(() => expect(addOrderPaymentAction).toHaveBeenCalledTimes(1))
    return addOrderPaymentAction.mock.calls[0][0] as { payments: { method: string; amount: number }[] }
  }

  it('"Obligatorio", employee without a shift: no "Efectivo", the explanation, the first method left by default', async () => {
    const view = await renderDialog(cashContext({ mode: 'REQUIRED' }))
    expect(nativeOptionValues()).toEqual(['CARD', 'TRANSFER'])
    expect(view.getByText(tCash.counterCashBlocked)).toBeTruthy()
    expect((await submitted()).payments).toEqual([{ method: 'CARD', amount: 1000 }])
  })

  it('"Obligatorio", supervisor who is not the owner, without a shift: also without "Efectivo"', async () => {
    await renderDialog(cashContext({ mode: 'REQUIRED', isSupervisor: true }))
    expect(nativeOptionValues()).toEqual(['CARD', 'TRANSFER'])
  })

  const keepsCash: [string, OrderDetailCashContext][] = [
    ['"Opcional" without a shift', cashContext({ mode: 'OPTIONAL' })],
    ['"Obligatorio", owner without a shift', cashContext({ mode: 'REQUIRED', isOwner: true, isSupervisor: true })],
    ['"Obligatorio", employee with a shift', cashContext({ mode: 'REQUIRED', openShift: { id: 'shift-mine', registerName: 'Caja principal' } })],
    ['"Sin cajas"', cashContext({ mode: 'DISABLED' })],
  ]
  for (const [name, context] of keepsCash) {
    it(`${name}: "Efectivo" stays, by default, without the explanation`, async () => {
      const view = await renderDialog(context)
      expect(nativeOptionValues()).toEqual(['CASH', 'CARD', 'TRANSFER'])
      expect(view.queryByText(tCash.counterCashBlocked)).toBeNull()
      expect((await submitted()).payments).toEqual([{ method: 'CASH', amount: 1000 }])
    })
  }
})

describe('PaymentActions: R6 buttons (the footer of the payments card)', () => {
  async function renderRow(context: OrderDetailCashContext | undefined, overrides: Partial<Payment> = {}, permissions = { canUpdateOrders: true, canProcessRefunds: true }) {
    const { PaymentActions } = await import('@/features/sales/components/order-detail/payment-actions')
    const { getPaymentActionFlags } = await import('@/features/sales/utils/get-payment-action-flags')
    const row = payment(overrides)
    const flags = getPaymentActionFlags({
      payment: row,
      orderLifecycleStatus: 'PROCESSING',
      cashContext: context ?? ORDER_DETAIL_NO_CASH_CONTEXT,
      ...permissions,
    })
    return render(
      <PaymentActions
        payment={row}
        currency="ARS"
        orderId="order-1"
        branchPaymentMethods={[branchMethod('CASH'), branchMethod('CARD'), branchMethod('TRANSFER')]}
        flags={flags}
      />,
    )
  }

  const voidButton = (view: ReturnType<typeof render>) => view.queryByRole('button', { name: tActions.voidPayment })
  const changeButton = (view: ReturnType<typeof render>) => view.queryByRole('button', { name: tActions.changePaymentMethod })

  it('someone else\'s open shift, without supervising: no "Cambiar método" and no "Anular"', async () => {
    const view = await renderRow(cashContext({ paymentShifts: { s1: paymentShift() } }), { cashShiftId: 's1' })
    expect(voidButton(view)).toBeNull()
    expect(changeButton(view)).toBeNull()
  })

  it('the same payment for a supervisor: both buttons', async () => {
    const view = await renderRow(cashContext({ isSupervisor: true, paymentShifts: { s1: paymentShift() } }), { cashShiftId: 's1' })
    expect(voidButton(view)).toBeTruthy()
    expect(changeButton(view)).toBeTruthy()
  })

  it('the viewer\'s own open shift: both buttons', async () => {
    const view = await renderRow(cashContext({ paymentShifts: { s1: paymentShift({ isViewerShift: true }) } }), { cashShiftId: 's1' })
    expect(voidButton(view)).toBeTruthy()
    expect(changeButton(view)).toBeTruthy()
  })

  for (const status of ['CLOSED', 'CONFLICT'] as const) {
    it(`${status} shift without supervising (even the shift's own cashier): no buttons`, async () => {
      const view = await renderRow(cashContext({ paymentShifts: { s1: paymentShift({ status, isViewerShift: true }) } }), { cashShiftId: 's1' })
      expect(voidButton(view)).toBeNull()
      expect(changeButton(view)).toBeNull()
    })
  }

  it('each button still needs its permission (supervisor without "Procesar reembolsos" sees only "Cambiar método")', async () => {
    const view = await renderRow(
      cashContext({ isSupervisor: true, paymentShifts: { s1: paymentShift({ status: 'CLOSED' }) } }),
      { cashShiftId: 's1' },
      { canUpdateOrders: true, canProcessRefunds: false },
    )
    expect(voidButton(view)).toBeNull()
    expect(changeButton(view)).toBeTruthy()
  })

  it('R6 also in "Sin cajas" when the payment has a shift (a test store that turned cash registers off)', async () => {
    const view = await renderRow(cashContext({ mode: 'DISABLED', paymentShifts: { s1: paymentShift({ status: 'CLOSED' }) } }), { cashShiftId: 's1' })
    expect(voidButton(view)).toBeNull()
    expect(changeButton(view)).toBeNull()
  })

  it('supervisor, closed shift: "Anular" opens the reason dialog with the warning; empty reason is not sent; the typed one is', async () => {
    const view = await renderRow(cashContext({ isSupervisor: true, paymentShifts: { s1: paymentShift({ status: 'CLOSED' }) } }), { cashShiftId: 's1' })
    fireEvent.click(voidButton(view)!)

    const warning = tCash.closedShiftAdjustment.replace('{cashier}', 'Ana').replace('{date}', formatShiftOpenedAt(OPENED_AT))
    await waitFor(() => expect(view.getByText(warning)).toBeTruthy())
    const dialog = view.getByRole('dialog')
    const submit = dialog.querySelector('button[type="submit"]') as HTMLButtonElement

    fireEvent.click(submit)
    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())
    expect(voidOrderPaymentAction).not.toHaveBeenCalled()

    // Only spaces is still empty
    const reason = dialog.querySelector('textarea[name="reason"]') as HTMLTextAreaElement
    fireEvent.change(reason, { target: { value: '   ' } })
    fireEvent.click(submit)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(voidOrderPaymentAction).not.toHaveBeenCalled()

    fireEvent.change(reason, { target: { value: 'Se cargó dos veces' } })
    // Like a person: the error goes away (onChange validation) before clicking again
    await waitFor(() => expect(view.queryByText(messages.errors.required) === null).toBe(true), { timeout: 5000 })
    fireEvent.click(submit)
    await waitFor(() => expect(voidOrderPaymentAction).toHaveBeenCalledTimes(1))
    expect(voidOrderPaymentAction.mock.calls[0][0]).toEqual({ orderId: 'order-1', paymentId: 'pay-1', reason: 'Se cargó dos veces' })
  })

  it('closed shift with an anonymized cashier: the warning names the register', async () => {
    const view = await renderRow(
      cashContext({ isSupervisor: true, paymentShifts: { s1: paymentShift({ status: 'CLOSED', cashierName: null }) } }),
      { cashShiftId: 's1' },
    )
    fireEvent.click(voidButton(view)!)
    const warning = tCash.closedShiftAdjustmentNoCashier.replace('{register}', 'Caja principal').replace('{date}', formatShiftOpenedAt(OPENED_AT))
    await waitFor(() => expect(view.getByText(warning)).toBeTruthy())
  })

  it('a payment without a shift: the plain confirmation, and the void goes without reason', async () => {
    const view = await renderRow(cashContext({ isSupervisor: true }))
    fireEvent.click(voidButton(view)!)
    await waitFor(() => expect(view.getByText(tActions.voidPaymentConfirmation)).toBeTruthy())
    const dialog = view.getByRole('dialog')
    expect(dialog.querySelector('textarea')).toBeNull()
    expect(dialog.querySelector('form')).toBeNull()
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === tActions.voidPayment)!)
    await waitFor(() => expect(voidOrderPaymentAction).toHaveBeenCalledTimes(1))
    expect(voidOrderPaymentAction.mock.calls[0][0]).toEqual({ orderId: 'order-1', paymentId: 'pay-1' })
  })

  it('no cash context at all (a real store): buttons as before, no reason dialog', async () => {
    const view = await renderRow(undefined)
    expect(voidButton(view)).toBeTruthy()
    expect(changeButton(view)).toBeTruthy()
  })
})

describe('ChangePaymentMethodDialog', () => {
  async function renderDialog(closedShift: OrderDetailPaymentShift | null | undefined) {
    const { ChangePaymentMethodDialog } = await import('@/features/sales/components/order-detail/change-payment-method-dialog')
    return render(
      <ChangePaymentMethodDialog
        orderId="order-1"
        payment={payment({ cashShiftId: closedShift ? 's1' : null })}
        currency="ARS"
        open
        onOpenChange={() => {}}
        branchPaymentMethods={[branchMethod('CASH'), branchMethod('CARD')]}
        {...(closedShift !== undefined ? { closedShift } : {})}
      />,
    )
  }

  const methodSelect = () => document.querySelector('select') as HTMLSelectElement
  const submit = (view: ReturnType<typeof render>) => fireEvent.click(view.getByRole('button', { name: tActions.confirmChangeMethod }))

  it('closed shift: the warning, a mandatory reason, and `reason` in the input', async () => {
    const view = await renderDialog(paymentShift({ status: 'CLOSED' }))
    const warning = tCash.closedShiftAdjustment.replace('{cashier}', 'Ana').replace('{date}', formatShiftOpenedAt(OPENED_AT))
    expect(view.getByText(warning)).toBeTruthy()

    fireEvent.change(methodSelect(), { target: { value: 'CARD' } })
    submit(view)
    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy())
    expect(changeOrderPaymentMethodAction).not.toHaveBeenCalled()

    fireEvent.change(document.querySelector('textarea[name="reason"]') as HTMLTextAreaElement, { target: { value: 'Pagó con tarjeta' } })
    await waitFor(() => expect(view.queryByText(messages.errors.required) === null).toBe(true), { timeout: 5000 })
    submit(view)
    await waitFor(() => expect(changeOrderPaymentMethodAction).toHaveBeenCalledTimes(1))
    expect(changeOrderPaymentMethodAction.mock.calls[0][0]).toEqual({ orderId: 'order-1', paymentId: 'pay-1', newMethod: 'CARD', reason: 'Pagó con tarjeta' })
  })

  for (const [name, closedShift] of [['null', null], ['absent', undefined]] as const) {
    it(`no closed shift (${name}): no warning, no reason field, no reason key`, async () => {
      const view = await renderDialog(closedShift)
      expect(document.querySelector('textarea[name="reason"]')).toBeNull()
      expect(view.queryByText(/turno ya cerrado/)).toBeNull()
      fireEvent.change(methodSelect(), { target: { value: 'CARD' } })
      submit(view)
      await waitFor(() => expect(changeOrderPaymentMethodAction).toHaveBeenCalledTimes(1))
      const input = changeOrderPaymentMethodAction.mock.calls[0][0]
      expect(input).toEqual({ orderId: 'order-1', paymentId: 'pay-1', newMethod: 'CARD' })
      expect('reason' in input).toBe(false)
    })
  }
})

describe('PaymentCardRow: the cash line', () => {
  async function renderRow(context: OrderDetailCashContext | undefined, overrides: Partial<Payment> = {}) {
    const { PaymentCardRow } = await import('@/features/sales/components/order-detail/payment-card-row')
    return render(
      <PaymentCardRow
        payment={payment(overrides)}
        currency="ARS"
        {...(context ? { cashContext: context } : {})}
      />,
    )
  }

  const shiftLine = tCash.paymentShift.replace('{register}', 'Caja principal').replace('{cashier}', 'Ana')

  it('"Sin cajas": neither "Sin caja" nor the register, also when the payment has a shift', async () => {
    const withShift = await renderRow(cashContext({ mode: 'DISABLED', paymentShifts: { s1: paymentShift() } }), { cashShiftId: 's1' })
    expect(withShift.queryByText(shiftLine)).toBeNull()
    expect(withShift.queryByText(/Caja principal/)).toBeNull()
    expect(withShift.queryByText(tCash.noShift)).toBeNull()
    cleanup()

    const withoutShift = await renderRow(cashContext({ mode: 'DISABLED' }))
    expect(withoutShift.queryByText(tCash.noShift)).toBeNull()
    cleanup()

    const noContext = await renderRow(undefined)
    expect(noContext.queryByText(tCash.noShift)).toBeNull()
  })

  it('"Opcional": "Caja principal · turno de Ana" with a shift, "Sin caja" without one', async () => {
    const withShift = await renderRow(cashContext({ paymentShifts: { s1: paymentShift() } }), { cashShiftId: 's1' })
    expect(withShift.getByText(shiftLine)).toBeTruthy()
    expect(withShift.queryByText(tCash.noShift)).toBeNull()
    cleanup()

    const withoutShift = await renderRow(cashContext())
    expect(withoutShift.getByText(tCash.noShift)).toBeTruthy()
  })

  it('"Obligatorio" behaves the same', async () => {
    const view = await renderRow(cashContext({ mode: 'REQUIRED', paymentShifts: { s1: paymentShift() } }), { cashShiftId: 's1' })
    expect(view.getByText(shiftLine)).toBeTruthy()
  })

  it('anonymized cashier: only the register name', async () => {
    const view = await renderRow(cashContext({ paymentShifts: { s1: paymentShift({ cashierName: null }) } }), { cashShiftId: 's1' })
    expect(view.getByText('Caja principal')).toBeTruthy()
    expect(view.queryByText(/turno de/)).toBeNull()
  })

  it('a shift the context does not have (another store): no line at all', async () => {
    const view = await renderRow(cashContext({ paymentShifts: {} }), { cashShiftId: 's-foreign' })
    expect(view.queryByText(tCash.noShift)).toBeNull()
    expect(view.queryByText(/Caja principal/)).toBeNull()
  })

  // Horacio's decision after the manual test (§6.2): the line only on a CAPTURED
  // payment. An unpaid MP link, a struck "Cambiar método" payment, a failed or
  // only authorized one show neither "Sin caja" nor the register.
  for (const status of ['PENDING', 'AUTHORIZED', 'FAILED', 'CANCELLED'] as const) {
    it(`"Opcional": a ${status} payment shows no cash line, with or without a shift`, async () => {
      const withoutShift = await renderRow(cashContext(), { status, method: 'MERCADOPAGO', mpExternalReference: 'ref-1' })
      expect(withoutShift.queryByText(tCash.noShift)).toBeNull()
      cleanup()
      const withShift = await renderRow(cashContext({ paymentShifts: { s1: paymentShift() } }), { status, cashShiftId: 's1' })
      expect(withShift.queryByText(shiftLine)).toBeNull()
      expect(withShift.queryByText(/Caja principal/)).toBeNull()
      expect(withShift.queryByText(tCash.noShift)).toBeNull()
    })
  }

  it('"Opcional": the same payments once CAPTURED do show their line', async () => {
    const withoutShift = await renderRow(cashContext(), { status: 'CAPTURED', method: 'MERCADOPAGO', mpExternalReference: 'ref-1' })
    expect(withoutShift.getByText(tCash.noShift)).toBeTruthy()
    cleanup()
    const withShift = await renderRow(cashContext({ paymentShifts: { s1: paymentShift() } }), { status: 'CAPTURED', cashShiftId: 's1' })
    expect(withShift.getByText(shiftLine)).toBeTruthy()
  })
})

describe('OrderDetailPaymentsList passes the context', () => {
  // A captured payment of 500 on a 1000 order: PARTIALLY_PAID keeps "Registrar
  // pago" (recovery mode) without enabling multiple payments
  async function renderList(context: OrderDetailCashContext | undefined, payments: Payment[]) {
    const { OrderDetailPaymentsList } = await import('@/features/sales/components/order-detail/order-detail-payments-list')
    return render(
      <OrderDetailPaymentsList
        payments={payments}
        currency="ARS"
        orderId="order-1"
        orderLifecycleStatus="PROCESSING"
        orderPaymentStatus="PARTIALLY_PAID"
        total={1000}
        paidTotal={500}
        checkoutSettings={null}
        branchPaymentMethods={[branchMethod('CASH'), branchMethod('CARD')]}
        canUpdateOrders
        canProcessRefunds
        {...(context ? { cashContext: context } : {})}
      />,
    )
  }

  it('"Obligatorio", employee without a shift: "Registrar pago" offers no "Efectivo"; the captured payment says "Sin caja", the pending one does not', async () => {
    const view = await renderList(cashContext({ mode: 'REQUIRED' }), [
      payment({ id: 'pay-1', status: 'CAPTURED', method: 'TRANSFER', amount: 500 }),
      payment({ id: 'pay-2', status: 'PENDING', method: 'TRANSFER', amount: 500 }),
    ])
    // One line only: the captured payment's
    expect(view.getAllByText(tCash.noShift)).toHaveLength(1)
    fireEvent.click(view.getByRole('button', { name: new RegExp(tActions.addPayment) }))
    await waitFor(() => expect(view.getByText(tCash.counterCashBlocked)).toBeTruthy())
    expect(nativeOptionValues()).toEqual(['CARD'])
  })

  it('no context (a real store): "Efectivo" is offered and no payment says "Sin caja"', async () => {
    const view = await renderList(undefined, [payment({ status: 'CAPTURED', method: 'TRANSFER', amount: 500 })])
    expect(view.queryByText(tCash.noShift)).toBeNull()
    fireEvent.click(view.getByRole('button', { name: new RegExp(tActions.addPayment) }))
    await waitFor(() => expect(nativeOptionValues()).toEqual(['CASH', 'CARD']))
    expect(view.queryByText(tCash.counterCashBlocked)).toBeNull()
    expect(view.getAllByText(tMethod.CASH).length).toBeGreaterThan(0)
  })
})
