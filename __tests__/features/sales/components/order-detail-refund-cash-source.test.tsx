/**
 * Order detail: where the money of a refund comes from (cash registers stage
 * 11, spec §4.10, §6.2)
 *
 * - RefundCashSourceField: without a shift "Efectivo de la caja" is disabled
 *   for an employee and for a supervisor who is not the owner ("Abrí una caja
 *   …"); the owner can pick it and sees "Queda sin caja."; with a shift and an
 *   amount above the expected the yellow R4 warning shows after the debounce;
 *   a failed check, or "Fuera de la caja", shows nothing and (the latter) asks
 *   nothing.
 * - useRefundCashCheck: nothing asked when off or with an invalid amount; two
 *   amounts in a row → one call, with the last one.
 * - OrderRefundDialog: no context or "Sin cajas" → no toggle and no
 *   `cashSource` key; "Opcional" → toggle and `cashSource`; a Mercado Pago
 *   payment with its number → no toggle in any mode. Starting choice follows
 *   pickDefaultRefundCashSource.
 * - CancelOrderDialog: with a deposit and "Devolver" → toggle only when the mode
 *   is not "Sin cajas", and `cashSource` sent; "Retener" or no deposit → no
 *   toggle and no `cashSource`; reopening starts again on the default.
 */

import { act, cleanup, fireEvent, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { OrderDetailCashContext, OrderRefundableEntry } from '@/features/sales/types/order-detail.types'
import messages from '@/messages/es.json'

import type { RefundCashSource } from '@prisma/client'

// The first render of each block also pays the dynamic imports: slow when the runner is busy
setDefaultTimeout(30000)

// ── Server actions (mocked: each would need a request and a database) ──

type CheckInput = { orderId: string; amount: number; source: 'REFUND' | 'CANCEL' }
let checkImpl: (input: CheckInput) => Promise<ServerResponse<{ exceedsExpected: boolean }>> = async () => ({ hasError: false, message: '', payload: { exceedsExpected: false } })
const getRefundCashCheckAction = mock((input: CheckInput) => checkImpl(input))
mock.module('@/features/cash-registers/actions/get-refund-cash-check.action', () => ({ getRefundCashCheckAction }))

const createOrderRefundAction = mock(async (input: Record<string, unknown>) => {
  void input
  return { hasError: false, message: '', payload: null }
})
mock.module('@/features/sales/actions/create-order-refund.action', () => ({ createOrderRefundAction }))

const cancelOrderAction = mock(async (input: Record<string, unknown>) => {
  void input
  return { hasError: false, message: '', payload: null }
})
mock.module('@/features/sales/actions/cancel-order.action', () => ({ cancelOrderAction }))

const getRefundReturnBranchOptionsAction = mock(async () => ({ hasError: false, message: '', payload: { required: false, branches: [], suggestedBranchId: null } }))
mock.module('@/features/sales/actions/get-refund-return-branch-options.action', () => ({ getRefundReturnBranchOptionsAction }))

const processMpRefundAction = mock(async () => ({ hasError: false, message: '', payload: null }))
mock.module('@/features/marketplace/actions/process-mp-refund.action', () => ({ processMpRefundAction }))
const getMpPaymentPayerAction = mock(async () => ({ hasError: false, message: '', payload: null }))
mock.module('@/features/marketplace/actions/get-mp-payment-payer.action', () => ({ getMpPaymentPayerAction }))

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

const tSource = messages.orders.refund.cashSource
const tActions = messages.orders.detail.actions
const tCancel = messages.orders.detail.cancel

function cashContext(overrides: Partial<OrderDetailCashContext> = {}): OrderDetailCashContext {
  return { mode: 'OPTIONAL', openShift: null, paymentShifts: {}, isOwner: false, isSupervisor: false, ...overrides }
}
const OPEN_SHIFT = { id: 'shift-mine', registerName: 'Caja principal' }

function entry(overrides: Partial<OrderRefundableEntry> = {}): OrderRefundableEntry {
  return { orderPaymentId: 'pay-1', method: 'CASH', amount: 1000, mpPaymentId: null, remainingAmount: 1000, alreadyRefunded: false, pendingRefundAmount: null, ...overrides }
}

const drawerButton = (view: ReturnType<typeof render>) => view.getByRole('button', { name: tSource.CASH_DRAWER }) as HTMLButtonElement
const outsideButton = (view: ReturnType<typeof render>) => view.getByRole('button', { name: tSource.OUTSIDE_DRAWER }) as HTMLButtonElement
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => {
  getRefundCashCheckAction.mockClear()
  createOrderRefundAction.mockClear()
  cancelOrderAction.mockClear()
  checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: false } })
})

afterEach(cleanup)

describe('RefundCashSourceField', () => {
  async function renderField(context: OrderDetailCashContext, initial: RefundCashSource = 'OUTSIDE_DRAWER', amount: number | null = 500) {
    const { RefundCashSourceField } = await import('@/features/sales/components/order-detail/refund-cash-source-field')
    const { useState } = await import('react')
    const onChange = mock((value: RefundCashSource) => { void value })
    function Host() {
      const [value, setValue] = useState<RefundCashSource>(initial)
      return (
        <RefundCashSourceField
          orderId="order-1"
          cashContext={context}
          value={value}
          onValueChange={(next) => { onChange(next); setValue(next) }}
          amount={amount}
          source="REFUND"
        />
      )
    }
    return { view: render(<Host />), onChange }
  }

  it('employee without a shift: "Efectivo de la caja" disabled with "Abrí una caja…"', async () => {
    const { view, onChange } = await renderField(cashContext())
    expect(drawerButton(view).disabled).toBe(true)
    expect(view.getByText(tSource.noShift)).toBeTruthy()
    fireEvent.click(drawerButton(view))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('supervisor who is not the owner, without a shift: also disabled (the server only spares the owner)', async () => {
    const { view } = await renderField(cashContext({ isSupervisor: true }))
    expect(drawerButton(view).disabled).toBe(true)
    expect(view.getByText(tSource.noShift)).toBeTruthy()
  })

  it('owner without a shift: enabled, and picking it says "Queda sin caja."; no R4 check without a shift', async () => {
    const { view, onChange } = await renderField(cashContext({ isOwner: true, isSupervisor: true }))
    expect(drawerButton(view).disabled).toBe(false)
    expect(view.queryByText(tSource.noShift)).toBeNull()
    expect(view.queryByText(tSource.ownerNoShift)).toBeNull()

    fireEvent.click(drawerButton(view))
    expect(onChange).toHaveBeenCalledWith('CASH_DRAWER')
    await waitFor(() => expect(view.getByText(tSource.ownerNoShift)).toBeTruthy())
    await sleep(400)
    expect(getRefundCashCheckAction).not.toHaveBeenCalled()
  })

  it('with a shift and an amount above the expected: the yellow warning shows after the debounce', async () => {
    checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: true } })
    const { view } = await renderField(cashContext({ openShift: OPEN_SHIFT }), 'CASH_DRAWER', 5000)
    expect(drawerButton(view).disabled).toBe(false)
    expect(view.queryByText(tSource.exceedsExpected)).toBeNull()
    expect(getRefundCashCheckAction).not.toHaveBeenCalled()

    await waitFor(() => expect(view.getByText(tSource.exceedsExpected)).toBeTruthy())
    expect(getRefundCashCheckAction).toHaveBeenCalledTimes(1)
    expect(getRefundCashCheckAction.mock.calls[0][0]).toEqual({ orderId: 'order-1', amount: 5000, source: 'REFUND' })
  })

  it('with a shift and an amount within the expected: no warning', async () => {
    const { view } = await renderField(cashContext({ openShift: OPEN_SHIFT }), 'CASH_DRAWER', 100)
    await waitFor(() => expect(getRefundCashCheckAction).toHaveBeenCalledTimes(1))
    await sleep(20)
    expect(view.queryByText(tSource.exceedsExpected)).toBeNull()
  })

  it('the check fails (error answer or thrown): no warning', async () => {
    checkImpl = async () => ({ hasError: true, message: 'errors.unexpected', payload: null })
    const first = await renderField(cashContext({ openShift: OPEN_SHIFT }), 'CASH_DRAWER', 5000)
    await waitFor(() => expect(getRefundCashCheckAction).toHaveBeenCalledTimes(1))
    await sleep(20)
    expect(first.view.queryByText(tSource.exceedsExpected)).toBeNull()
    cleanup()

    checkImpl = async () => { throw new Error('offline') }
    const second = await renderField(cashContext({ openShift: OPEN_SHIFT }), 'CASH_DRAWER', 5000)
    await waitFor(() => expect(getRefundCashCheckAction).toHaveBeenCalledTimes(2))
    await sleep(20)
    expect(second.view.queryByText(tSource.exceedsExpected)).toBeNull()
  })

  it('"Fuera de la caja": the check is never asked and the warning goes away', async () => {
    checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: true } })
    const outside = await renderField(cashContext({ openShift: OPEN_SHIFT }), 'OUTSIDE_DRAWER', 5000)
    await sleep(400)
    expect(getRefundCashCheckAction).not.toHaveBeenCalled()
    expect(outside.view.queryByText(tSource.exceedsExpected)).toBeNull()

    // Switching to the drawer asks; going back hides the warning without asking again
    fireEvent.click(drawerButton(outside.view))
    await waitFor(() => expect(outside.view.getByText(tSource.exceedsExpected)).toBeTruthy())
    fireEvent.click(outsideButton(outside.view))
    await waitFor(() => expect(outside.view.queryByText(tSource.exceedsExpected)).toBeNull())
    expect(getRefundCashCheckAction).toHaveBeenCalledTimes(1)
  })
})

describe('useRefundCashCheck', () => {
  async function hook(initial: { amount: number | null | undefined; enabled: boolean }) {
    const { useRefundCashCheck } = await import('@/features/sales/hooks/use-refund-cash-check')
    return renderHook(
      ({ amount, enabled }: { amount: number | null | undefined; enabled: boolean }) =>
        useRefundCashCheck({ orderId: 'order-1', amount, enabled, source: 'CANCEL' }),
      { initialProps: initial },
    )
  }

  it('off, or with an amount of 0, NaN, negative, null or undefined: never asks and answers false', async () => {
    checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: true } })
    const cases: { amount: number | null | undefined; enabled: boolean }[] = [
      { amount: 5000, enabled: false },
      { amount: 0, enabled: true },
      { amount: Number.NaN, enabled: true },
      { amount: -10, enabled: true },
      { amount: null, enabled: true },
      { amount: undefined, enabled: true },
    ]
    for (const props of cases) {
      const { result, unmount } = await hook(props)
      expect(result.current).toBe(false)
      unmount()
    }
    await sleep(400)
    expect(getRefundCashCheckAction).not.toHaveBeenCalled()
  })

  it('two amounts in a row: one call, with the last one (and the source of the dialog)', async () => {
    checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: true } })
    const { result, rerender } = await hook({ amount: 100, enabled: true })
    rerender({ amount: 2000, enabled: true })

    await waitFor(() => expect(result.current).toBe(true))
    expect(getRefundCashCheckAction).toHaveBeenCalledTimes(1)
    expect(getRefundCashCheckAction.mock.calls[0][0]).toEqual({ orderId: 'order-1', amount: 2000, source: 'CANCEL' })
  })

  it('an answer that becomes invalid (amount cleared) goes back to false at once', async () => {
    checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: true } })
    const { result, rerender } = await hook({ amount: 2000, enabled: true })
    await waitFor(() => expect(result.current).toBe(true))
    rerender({ amount: null, enabled: true })
    expect(result.current).toBe(false)
  })

  it('a slow answer for an old amount does not overwrite the newer one', async () => {
    let resolveFirst: ((value: ServerResponse<{ exceedsExpected: boolean }>) => void) | null = null
    checkImpl = (input) =>
      input.amount === 9000
        ? new Promise((resolve) => { resolveFirst = resolve })
        : Promise.resolve({ hasError: false, message: '', payload: { exceedsExpected: false } })
    const { result, rerender } = await hook({ amount: 9000, enabled: true })
    await waitFor(() => expect(getRefundCashCheckAction).toHaveBeenCalledTimes(1))
    rerender({ amount: 10, enabled: true })
    await waitFor(() => expect(getRefundCashCheckAction).toHaveBeenCalledTimes(2))
    await act(async () => {
      resolveFirst?.({ hasError: false, message: '', payload: { exceedsExpected: true } })
      await sleep(10)
    })
    expect(result.current).toBe(false)
  })
})

describe('OrderRefundDialog', () => {
  async function renderDialog(entries: OrderRefundableEntry[], context?: OrderDetailCashContext) {
    const { OrderRefundDialog } = await import('@/features/sales/components/order-detail/order-refund-dialog')
    const onOpenChange = mock((open: boolean) => { void open })
    const view = render(
      <OrderRefundDialog
        orderId="order-1"
        currency="ARS"
        refundableAmount={1000}
        entries={entries}
        refundLines={[]}
        canProcessRefunds
        open
        onOpenChange={onOpenChange}
        {...(context ? { cashContext: context } : {})}
      />,
    )
    return { view, onOpenChange }
  }

  const confirm = (view: ReturnType<typeof render>) => fireEvent.click(view.getByRole('button', { name: tActions.confirmRefund }))

  it('no cash context: no toggle, and the action gets no cashSource key', async () => {
    const { view } = await renderDialog([entry()])
    expect(view.queryByText(tSource.label)).toBeNull()
    confirm(view)
    await waitFor(() => expect(createOrderRefundAction).toHaveBeenCalledTimes(1))
    const input = createOrderRefundAction.mock.calls[0][0]
    expect(input).toMatchObject({ orderId: 'order-1', amount: 1000 })
    expect('cashSource' in input).toBe(false)
  })

  it('"Sin cajas" (DISABLED, even with a shift): no toggle and no cashSource key', async () => {
    const { view } = await renderDialog([entry()], cashContext({ mode: 'DISABLED', openShift: OPEN_SHIFT }))
    expect(view.queryByText(tSource.label)).toBeNull()
    confirm(view)
    await waitFor(() => expect(createOrderRefundAction).toHaveBeenCalledTimes(1))
    expect('cashSource' in createOrderRefundAction.mock.calls[0][0]).toBe(false)
  })

  it('"Opcional" with a shift and a cash payment: starts on the drawer and sends it', async () => {
    const { view } = await renderDialog([entry()], cashContext({ openShift: OPEN_SHIFT }))
    expect(view.getByText(tSource.label)).toBeTruthy()
    expect(drawerButton(view).getAttribute('aria-pressed')).toBe('true')
    confirm(view)
    await waitFor(() => expect(createOrderRefundAction).toHaveBeenCalledTimes(1))
    expect(createOrderRefundAction.mock.calls[0][0]).toMatchObject({ cashSource: 'CASH_DRAWER' })
  })

  it('"Opcional" with a shift and a card payment: starts outside the drawer; switching sends the drawer', async () => {
    const { view } = await renderDialog([entry({ method: 'CARD' })], cashContext({ openShift: OPEN_SHIFT }))
    expect(outsideButton(view).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(drawerButton(view))
    confirm(view)
    await waitFor(() => expect(createOrderRefundAction).toHaveBeenCalledTimes(1))
    expect(createOrderRefundAction.mock.calls[0][0]).toMatchObject({ cashSource: 'CASH_DRAWER' })
  })

  it('"Obligatorio", employee without a shift: drawer disabled, outside sent', async () => {
    const { view } = await renderDialog([entry()], cashContext({ mode: 'REQUIRED' }))
    expect(drawerButton(view).disabled).toBe(true)
    confirm(view)
    await waitFor(() => expect(createOrderRefundAction).toHaveBeenCalledTimes(1))
    expect(createOrderRefundAction.mock.calls[0][0]).toMatchObject({ cashSource: 'OUTSIDE_DRAWER' })
  })

  for (const mode of ['DISABLED', 'OPTIONAL', 'REQUIRED'] as const) {
    it(`a Mercado Pago payment with its number (${mode}): no toggle`, async () => {
      const { view } = await renderDialog(
        [entry({ method: 'MERCADOPAGO', mpPaymentId: '123456' })],
        cashContext({ mode, openShift: OPEN_SHIFT, isOwner: true, isSupervisor: true }),
      )
      expect(view.queryByText(tSource.label)).toBeNull()
      expect(view.queryByRole('button', { name: tSource.CASH_DRAWER })).toBeNull()
    })
  }
})

describe('CancelOrderDialog', () => {
  async function renderDialog(props: { localRefundableAmount: number; context?: OrderDetailCashContext; defaultCashSource?: RefundCashSource; open?: boolean }) {
    const { CancelOrderDialog } = await import('@/features/sales/components/order-detail/cancel-order-dialog')
    const onOpenChange = mock((open: boolean) => { void open })
    const element = (open: boolean) => (
      <CancelOrderDialog
        orderId="order-1"
        open={open}
        onOpenChange={onOpenChange}
        localRefundableAmount={props.localRefundableAmount}
        canProcessRefunds
        currency="ARS"
        {...(props.context ? { cashContext: props.context } : {})}
        {...(props.defaultCashSource ? { defaultCashSource: props.defaultCashSource } : {})}
      />
    )
    const view = render(element(props.open ?? true))
    return { view, onOpenChange, rerenderOpen: (open: boolean) => view.rerender(element(open)) }
  }

  function depositSelect(): HTMLSelectElement {
    const select = Array.from(document.querySelectorAll('select')).find((s) => s.querySelector('option[value="REFUND"]'))
    if (!select) throw new Error('no deposit select')
    return select as HTMLSelectElement
  }

  const confirm = (view: ReturnType<typeof render>) => fireEvent.click(view.getByRole('button', { name: tActions.cancelConfirm }))

  it('deposit + "Devolver" in "Opcional": toggle shows and cashSource is sent', async () => {
    const { view } = await renderDialog({ localRefundableAmount: 200, context: cashContext({ openShift: OPEN_SHIFT }), defaultCashSource: 'CASH_DRAWER' })
    expect(view.queryByText(tSource.label)).toBeNull()
    fireEvent.change(depositSelect(), { target: { value: 'REFUND' } })
    await waitFor(() => expect(view.getByText(tSource.label)).toBeTruthy())
    expect(drawerButton(view).getAttribute('aria-pressed')).toBe('true')

    confirm(view)
    await waitFor(() => expect(cancelOrderAction).toHaveBeenCalledTimes(1))
    expect(cancelOrderAction.mock.calls[0][0]).toMatchObject({ orderId: 'order-1', depositDecision: 'REFUND', cashSource: 'CASH_DRAWER' })
  })

  it('deposit + "Devolver" asks the R4 check with source CANCEL and the deposit amount', async () => {
    checkImpl = async () => ({ hasError: false, message: '', payload: { exceedsExpected: true } })
    const { view } = await renderDialog({ localRefundableAmount: 200, context: cashContext({ openShift: OPEN_SHIFT }), defaultCashSource: 'CASH_DRAWER' })
    fireEvent.change(depositSelect(), { target: { value: 'REFUND' } })
    await waitFor(() => expect(view.getByText(tSource.exceedsExpected)).toBeTruthy())
    expect(getRefundCashCheckAction.mock.calls[0][0]).toEqual({ orderId: 'order-1', amount: 200, source: 'CANCEL' })
  })

  it('deposit + "Devolver" in "Sin cajas" (and with no context): no toggle, no cashSource', async () => {
    for (const context of [cashContext({ mode: 'DISABLED', openShift: OPEN_SHIFT }), undefined]) {
      cancelOrderAction.mockClear()
      const { view } = await renderDialog({ localRefundableAmount: 200, context, defaultCashSource: 'CASH_DRAWER' })
      fireEvent.change(depositSelect(), { target: { value: 'REFUND' } })
      await waitFor(() => expect(view.getByRole('button', { name: tActions.cancelConfirm })).toBeTruthy())
      expect(view.queryByText(tSource.label)).toBeNull()
      confirm(view)
      await waitFor(() => expect(cancelOrderAction).toHaveBeenCalledTimes(1))
      expect(cancelOrderAction.mock.calls[0][0]).toMatchObject({ depositDecision: 'REFUND' })
      expect('cashSource' in cancelOrderAction.mock.calls[0][0]).toBe(false)
      cleanup()
    }
  })

  it('deposit + "Retener": no toggle and no cashSource', async () => {
    const { view } = await renderDialog({ localRefundableAmount: 200, context: cashContext({ openShift: OPEN_SHIFT }), defaultCashSource: 'CASH_DRAWER' })
    fireEvent.change(depositSelect(), { target: { value: 'KEEP' } })
    // "Motivo" is also the start of "Motivo (opcional)": find the field by its name
    const keptReason = () => document.querySelector('textarea[name="depositKeptReason"]') as HTMLTextAreaElement | null
    await waitFor(() => expect(keptReason()).toBeTruthy())
    expect(view.getByText(tCancel.depositKeptReasonLabel)).toBeTruthy()
    expect(view.queryByText(tSource.label)).toBeNull()
    fireEvent.change(keptReason()!, { target: { value: 'No vino a buscarlo' } })

    confirm(view)
    await waitFor(() => expect(cancelOrderAction).toHaveBeenCalledTimes(1))
    const input = cancelOrderAction.mock.calls[0][0]
    expect(input).toMatchObject({ depositDecision: 'KEEP', depositKeptReason: 'No vino a buscarlo' })
    expect('cashSource' in input).toBe(false)
  })

  it('no deposit: no toggle and no cashSource, in any mode', async () => {
    const { view } = await renderDialog({ localRefundableAmount: 0, context: cashContext({ openShift: OPEN_SHIFT }), defaultCashSource: 'CASH_DRAWER' })
    expect(view.queryByText(tSource.label)).toBeNull()
    expect(document.querySelector('option[value="REFUND"]')).toBeNull()
    confirm(view)
    await waitFor(() => expect(cancelOrderAction).toHaveBeenCalledTimes(1))
    const input = cancelOrderAction.mock.calls[0][0]
    expect(input.depositDecision).toBeUndefined()
    expect('cashSource' in input).toBe(false)
  })

  it('reopening the dialog starts again on the default choice', async () => {
    const { view, rerenderOpen } = await renderDialog({ localRefundableAmount: 200, context: cashContext({ openShift: OPEN_SHIFT }), defaultCashSource: 'CASH_DRAWER' })
    fireEvent.change(depositSelect(), { target: { value: 'REFUND' } })
    await waitFor(() => expect(view.getByText(tSource.label)).toBeTruthy())
    fireEvent.click(outsideButton(view))
    await waitFor(() => expect(outsideButton(view).getAttribute('aria-pressed')).toBe('true'))

    rerenderOpen(false)
    rerenderOpen(true)
    // The form keeps "Devolver" (it lives outside the content); the toggle is back on the default
    await waitFor(() => expect(view.getByText(tSource.label)).toBeTruthy())
    expect(drawerButton(view).getAttribute('aria-pressed')).toBe('true')
  })
})
