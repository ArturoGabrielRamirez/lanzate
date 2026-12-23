/**
 * useReconcilePaymentRows (fast-load stage 9b, spec 4.7, D22 / D24)
 *
 * The hook runs against the REAL PosCheckoutProvider (no mocks) next to the REAL `useDepositPrefill`,
 * in the order the checkout dialog has them (reconcile first): a test drives the methods, the mode,
 * the total and the rows the way the checkout does.
 * - a method that is not offered is replaced on mount (loaded data) and when a new list arrives;
 * - it changes the method only: id and amount stay, so the default deposit in "Reservar" is not
 *   pushed around and nothing is written twice;
 * - the late write (the re-price of `handleCheckout` writes the row array it captured, with the old
 *   method): corrected on the next render, without a loop;
 * - idempotent: rows already offered, or a list that is the same in content, write nothing;
 * - the residual case D24 (a new list and a change of total in the same render): converges on the method.
 */

import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { useEffect } from 'react'

import { PosCheckoutProvider, usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { useDepositPrefill } from '@/features/sales/hooks/use-deposit-prefill'
import { useReconcilePaymentRows } from '@/features/sales/hooks/use-reconcile-payment-rows'
import type { CheckoutPaymentRow, PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import type { BuildPaymentRow } from '@/features/sales/types/deposit-prefill.types'
import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

afterEach(cleanup)

const buildRow: BuildPaymentRow = (key, base) => ({
  id: `built-${key}-${base}`,
  method: key as CheckoutPaymentRow['method'],
  amount: base.toFixed(2),
})

function method(name: string): BranchPaymentMethodRow {
  return { id: name, method: name, customKey: null, label: null, isEnabled: true } as unknown as BranchPaymentMethodRow
}
const NO_CASH = [method('CARD'), method('TRANSFER')]
const WITH_CASH = [method('CASH'), method('CARD')]

function row(methodName: string, amount: string, id = 'row-1'): CheckoutPaymentRow {
  return { id, method: methodName, amount } as CheckoutPaymentRow
}

type Ctx = ReturnType<typeof usePosCheckoutContext>
interface Handles {
  ctx: Ctx | null
  /** Every distinct array of rows the form held (so a write shows as one more entry). */
  history: CheckoutPaymentRow[][]
}
const handles: Handles = { ctx: null, history: [] }

function Reader() {
  const ctx = usePosCheckoutContext()
  useEffect(() => {
    handles.ctx = ctx
    if (handles.history.at(-1) !== ctx.values.payments) handles.history.push(ctx.values.payments)
  })
  return null
}

interface ProbeProps {
  methods: BranchPaymentMethodRow[] | null
  fiadoEnabled?: boolean
  total: number
  percent: number | undefined
}
function Probe({ methods, fiadoEnabled, total, percent }: ProbeProps) {
  useReconcilePaymentRows(methods, fiadoEnabled)
  useDepositPrefill({ percent, orderTotal: total, buildRow })
  return null
}

interface MountOptions extends Partial<ProbeProps> {
  mode?: PosCheckoutMode
  payments?: CheckoutPaymentRow[]
}
function Harness({ mode, payments, ...probe }: MountOptions & ProbeProps) {
  return (
    <PosCheckoutProvider initialValues={{ checkoutMode: mode ?? 'PAID', payments: payments ?? [row('CASH', '1000.00')] } as Partial<PosCheckoutFormState>}>
      <Reader />
      <Probe {...probe} />
    </PosCheckoutProvider>
  )
}

function mount(options: MountOptions = {}) {
  handles.ctx = null
  handles.history = []
  const base = { methods: options.methods === undefined ? WITH_CASH : options.methods, fiadoEnabled: options.fiadoEnabled, total: options.total ?? 1000, percent: 'percent' in options ? options.percent : 30 }
  const initial = { mode: options.mode, payments: options.payments }
  const view = render(<Harness {...initial} {...base} />)
  return {
    /** Rerender with other inputs (the initial rows and mode only count on the first mount). */
    set: (patch: Partial<ProbeProps>) => view.rerender(<Harness {...initial} {...base} {...patch} />),
  }
}

const rows = () => handles.ctx?.values.payments ?? []
const writes = () => handles.history.length - 1
const setValues = (patch: Partial<PosCheckoutFormState>) => act(() => handles.ctx?.setValues(patch))

describe('useReconcilePaymentRows: on mount, with the data already loaded', () => {
  it('cash is off: the row moves to the first offered method, with its id and its amount', () => {
    mount({ methods: NO_CASH, payments: [row('CASH', '1000.00', 'opening')] })

    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toMatchObject({ id: 'opening', method: 'CARD', amount: '1000.00' })
    expect(writes()).toBe(1)
  })

  it('the row\'s method is offered: nothing is written (same array)', () => {
    const initial = [row('CASH', '1000.00')]
    mount({ methods: WITH_CASH, payments: initial })

    expect(rows()).toBe(initial)
    expect(writes()).toBe(0)
  })

  it('the methods are not known yet (null): the rows are left alone', () => {
    const initial = [row('CASH', '1000.00')]
    mount({ methods: null, payments: initial })

    expect(rows()).toBe(initial)
    expect(writes()).toBe(0)
  })

  it('an empty list (no methods configured): the rows are left alone', () => {
    const initial = [row('CASH', '1000.00')]
    mount({ methods: [], payments: initial })

    expect(rows()).toBe(initial)
  })
})

describe('useReconcilePaymentRows: the default deposit in "Reservar" is not pushed around', () => {
  it('opening in Reservar at the deposit with cash off: the method changes, the amount (300) does not, and nothing else is written', () => {
    mount({ methods: NO_CASH, mode: 'RESERVED', payments: [row('CASH', '300.00', 'opening')], percent: 30, total: 1000 })

    expect(rows()[0]).toMatchObject({ id: 'opening', method: 'CARD', amount: '300.00' })
    // One write (the method); the deposit hook found the row at the deposit and wrote nothing
    expect(writes()).toBe(1)
  })

  it('a deposit amount the cashier edited (450) keeps its amount when its method is reconciled', () => {
    mount({ methods: NO_CASH, mode: 'RESERVED', payments: [row('CASH', '450', 'edited')], percent: 30, total: 1000 })

    expect(rows()[0]).toMatchObject({ method: 'CARD', amount: '450' })
  })

  it('after reconciling in Reservar, a change of total moves the deposit once (330), and the method stays', () => {
    const view = mount({ methods: NO_CASH, mode: 'RESERVED', payments: [row('CASH', '300.00')], percent: 30, total: 1000 })
    const before = writes()

    view.set({ total: 1100 })

    expect(rows()).toHaveLength(1)
    expect(rows()[0].method).toBe('CARD')
    expect(rows()[0].amount).toBe('330.00')
    expect(writes()).toBe(before + 1)
  })
})

describe('useReconcilePaymentRows: a late write with the old row', () => {
  it('the .then of handleCheckout rewrites the row it captured (cash): it is corrected, with no loop', () => {
    mount({ methods: NO_CASH, payments: [row('CASH', '1000.00', 'opening')] })
    expect(rows()[0].method).toBe('CARD')
    const writesBefore = writes()

    // What handleCheckout does when the re-price ends: `payments` as captured at the click, amount resynced
    setValues({ payments: [row('CASH', '1100.00', 'opening')] })

    expect(rows()[0]).toMatchObject({ id: 'opening', method: 'CARD', amount: '1100.00' })
    // The late write and its correction: two entries, then it settles
    expect(writes()).toBe(writesBefore + 2)
    act(() => {})
    expect(writes()).toBe(writesBefore + 2)
  })

  it('a late write that lands while the data is still loading is corrected when the list arrives', () => {
    const view = mount({ methods: null })
    setValues({ payments: [row('CASH', '1100.00', 'opening')] })
    expect(rows()[0].method).toBe('CASH')

    view.set({ methods: NO_CASH })

    expect(rows()[0]).toMatchObject({ method: 'CARD', amount: '1100.00' })
  })

  it('a late write with an offered method does not fire anything', () => {
    mount({ methods: NO_CASH, payments: [row('CARD', '1000.00', 'opening')] })
    const writesBefore = writes()

    setValues({ payments: [row('CARD', '1100.00', 'opening')] })

    expect(writes()).toBe(writesBefore + 1)
    expect(rows()[0].amount).toBe('1100.00')
  })
})

describe('useReconcilePaymentRows: a new list', () => {
  it('a method that was offered and no longer is (a refresh): the row moves to the first offered', () => {
    const view = mount({ methods: WITH_CASH, payments: [row('CARD', '1000.00', 'a')] })
    expect(rows()[0].method).toBe('CARD')

    view.set({ methods: [method('TRANSFER'), method('CASH')] })

    expect(rows()[0]).toMatchObject({ id: 'a', method: 'TRANSFER', amount: '1000.00' })
  })

  it('a list that is a new array with the same content writes nothing', () => {
    const view = mount({ methods: WITH_CASH, payments: [row('CASH', '1000.00')] })

    view.set({ methods: [method('CASH'), method('CARD')] })
    view.set({ methods: [method('CASH'), method('CARD')] })

    expect(writes()).toBe(0)
  })

  it('a refresh that brings the method back does not move the row afterwards', () => {
    const view = mount({ methods: NO_CASH, payments: [row('CASH', '1000.00')] })
    expect(rows()[0].method).toBe('CARD')

    view.set({ methods: WITH_CASH })

    expect(rows()[0].method).toBe('CARD')
  })

  it('only the row with a method that is off changes when there are several (the amounts and the others stay)', () => {
    const other = row('CARD', '600.00', 'b')
    mount({ methods: NO_CASH, payments: [row('CASH', '400.00', 'a'), other] })

    expect(rows().map((r) => [r.id, r.method, r.amount])).toEqual([
      ['a', 'CARD', '400.00'],
      ['b', 'CARD', '600.00'],
    ])
    expect(rows()[1]).toBe(other)
  })
})

describe('useReconcilePaymentRows: fiado', () => {
  it('a row with ACCOUNT moves with fiado on or off (ACCOUNT is paused in the app: it is never offered)', () => {
    mount({ methods: [method('CASH'), method('ACCOUNT')], fiadoEnabled: true, payments: [row('ACCOUNT', '1000.00')] })

    expect(rows()[0]).toMatchObject({ method: 'CASH', amount: '1000.00' })
  })

  it('fiadoEnabled changing from undefined to true re-runs the reconciliation without breaking the rows', () => {
    const view = mount({ methods: WITH_CASH, fiadoEnabled: undefined, payments: [row('CASH', '1000.00')] })

    view.set({ fiadoEnabled: true })

    expect(rows()[0]).toMatchObject({ method: 'CASH', amount: '1000.00' })
    expect(writes()).toBe(0)
  })
})

describe('useReconcilePaymentRows: idempotence (no loop)', () => {
  it('after reconciling, re-rendering many times writes nothing more', () => {
    const view = mount({ methods: NO_CASH, payments: [row('CASH', '1000.00')] })
    const writesAfter = writes()

    for (let i = 0; i < 5; i++) view.set({})

    expect(writes()).toBe(writesAfter)
  })
})

describe('useReconcilePaymentRows: the residual case D24 (documented)', () => {
  it('a new list and a change of total in the same render, in Reservar: the deposit hook overwrites the first write from the old row, and the method converges on the next render', () => {
    const view = mount({ methods: WITH_CASH, mode: 'RESERVED', payments: [row('CASH', '300.00', 'opening')], percent: 30, total: 1000 })
    expect(rows()[0].method).toBe('CASH')

    // Cash goes off and the total moves in the same render
    view.set({ methods: NO_CASH, total: 1100 })

    expect(rows()).toHaveLength(1)
    // The method converged (not CASH), and the deposit follows the new total
    expect(rows()[0].method).toBe('CARD')
    expect(rows()[0].amount).toBe('330.00')
    // And it settled
    const settled = writes()
    act(() => {})
    expect(writes()).toBe(settled)
  })
})
