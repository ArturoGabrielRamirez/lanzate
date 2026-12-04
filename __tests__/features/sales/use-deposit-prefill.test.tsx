/**
 * useDepositPrefill + singlePaymentRow tests (settings reorganization, stage 3)
 *
 * The hook runs against the real PosCheckoutProvider (no mocks): a test drives
 * the mode, the rows and the total the way the checkout does.
 * - entering "Reservar" proposes the deposit, leaving brings the full total back;
 * - a row the cashier edited is never touched;
 * - remount of the step in "Reservar" (never writes, adopts) and a total that
 *   changes after it;
 * - a full-total row left by "Un solo método" (payment-item.tsx): the hook does
 *   not react to it;
 * - case B (no rows when entering "Reservar");
 * - order between the hook and the PRICES_CHANGED continuation (D16);
 * - singlePaymentRow(key, base) of useSurchargedPaymentRows, with and without surcharge.
 */

import { act, cleanup, render, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { useEffect, useState } from 'react'

import { PosCheckoutProvider, usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { useDepositPrefill } from '@/features/sales/hooks/use-deposit-prefill'
import { useSurchargedPaymentRows } from '@/features/sales/hooks/use-surcharged-payment-rows'
import type { CheckoutPaymentRow, PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import type { BuildPaymentRow } from '@/features/sales/types/deposit-prefill.types'
import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'
import { resyncRowsAfterRefresh } from '@/features/sales/utils/calculate-deposit-prefill'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

afterEach(cleanup)

// CARD carries a 10% surcharge. Defined once: the hook depends on the identity of buildRow.
const buildRow: BuildPaymentRow = (key, base) => ({
  id: `built-${key}-${base}`,
  method: key as CheckoutPaymentRow['method'],
  amount: (key === 'CARD' ? base * 1.1 : base).toFixed(2),
})
const surchargeOf = (r: CheckoutPaymentRow, base: number) => (r.method === 'CARD' ? base * 0.1 : 0)

function row(amount: string, method = 'CASH', id = 'row-1'): CheckoutPaymentRow {
  return { id, method: method as CheckoutPaymentRow['method'], amount }
}

type Ctx = ReturnType<typeof usePosCheckoutContext>

interface Handles {
  ctx: Ctx | null
  hide: () => void
  show: () => void
}

interface HarnessProps {
  percent: number | undefined
  total: number
  mode: PosCheckoutMode
  payments: CheckoutPaymentRow[]
}

function Probe({ percent, total }: { percent: number | undefined; total: number }) {
  useDepositPrefill({ percent, orderTotal: total, buildRow })
  return null
}

// Module-level bridge between the components under test and the test body
const handles: Handles = { ctx: null, hide: () => {}, show: () => {} }

/** Always-mounted reader of the form state, so the test sees the rows while the Probe is unmounted. */
function Reader() {
  const ctx = usePosCheckoutContext()
  useEffect(() => {
    handles.ctx = ctx
  })
  return null
}

function Controls({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    handles.hide = () => setVisible(false)
    handles.show = () => setVisible(true)
  }, [])
  return <>{visible ? children : null}</>
}

function Harness({ percent, total, mode, payments }: HarnessProps) {
  return (
    <PosCheckoutProvider initialValues={{ checkoutMode: mode, payments } as Partial<PosCheckoutFormState>}>
      <Reader />
      <Controls>
        <Probe percent={percent} total={total} />
      </Controls>
    </PosCheckoutProvider>
  )
}

function mountHarness(initial: { percent?: number | undefined; total?: number; mode?: PosCheckoutMode; payments?: CheckoutPaymentRow[] } = {}) {
  handles.ctx = null
  const props = {
    percent: 'percent' in initial ? initial.percent : 30,
    total: initial.total ?? 1000,
    mode: initial.mode ?? 'PAID',
    payments: initial.payments ?? [row('1000.00')],
  }
  const view = render(<Harness {...props} />)
  return {
    handles,
    setTotal: (total: number) => view.rerender(<Harness {...props} total={total} />),
    setPercent: (percent: number | undefined) => view.rerender(<Harness {...props} percent={percent} />),
  }
}

const amounts = (h: Handles) => h.ctx?.values.payments.map((p) => p.amount)
const setMode = (h: Handles, mode: PosCheckoutMode) => act(() => h.ctx?.setValues({ checkoutMode: mode }))
const setRows = (h: Handles, payments: CheckoutPaymentRow[]) => act(() => h.ctx?.setValues({ payments }))

describe('useDepositPrefill: entering and leaving "Reservar"', () => {
  it('Pagar -> Reservar proposes the deposit; back to Pagar returns the full total', () => {
    const { handles } = mountHarness()
    expect(amounts(handles)).toEqual(['1000.00'])

    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['300.00'])

    setMode(handles, 'PAID')
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('an amount the cashier edited (450) is not overwritten going to Pagar and back', () => {
    const { handles } = mountHarness()
    setMode(handles, 'RESERVED')
    setRows(handles, [row('450', 'CASH', 'row-1')])

    setMode(handles, 'PAID')
    expect(amounts(handles)).toEqual(['450'])
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['450'])
  })

  it('percent 0: nothing changes in either direction', () => {
    const { handles } = mountHarness({ percent: 0 })
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['1000.00'])
    setMode(handles, 'PAID')
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('percent undefined: nothing changes', () => {
    const { handles } = mountHarness({ percent: undefined })
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('percent 100: Reservar keeps the full total', () => {
    const { handles } = mountHarness({ percent: 100 })
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('with several rows nothing is touched', () => {
    const { handles } = mountHarness({ payments: [row('500.00', 'CASH', 'a'), row('500.00', 'TRANSFER', 'b')] })
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['500.00', '500.00'])
  })

  it('with a surcharged method: Reservar shows the deposit plus its surcharge, Pagar the total plus its surcharge', () => {
    const { handles } = mountHarness({ payments: [row('1100.00', 'CARD')] })
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['330.00'])
    expect(handles.ctx?.values.payments[0].method).toBe('CARD')
    setMode(handles, 'PAID')
    expect(amounts(handles)).toEqual(['1100.00'])
  })

  it('the other modes (UNPAID, PREORDER) behave as leaving Reservar', () => {
    const { handles } = mountHarness()
    setMode(handles, 'RESERVED')
    setMode(handles, 'UNPAID')
    expect(amounts(handles)).toEqual(['1000.00'])
  })
})

describe('useDepositPrefill: opening in "Reservar" and total that changes', () => {
  it('first run in RESERVED with the row at the deposit: does not write (same array)', () => {
    const rows = [row('300.00')]
    const { handles } = mountHarness({ mode: 'RESERVED', payments: rows })
    expect(handles.ctx?.values.payments).toBe(rows)
  })

  it('case A: the opening row at the deposit, then the total goes 1000 -> 1100: 330', () => {
    const { handles, setTotal } = mountHarness({ mode: 'RESERVED', payments: [row('300.00')] })
    setTotal(1100)
    expect(amounts(handles)).toEqual(['330.00'])
  })

  it('case A: the opening resync got there first (330 already) and then the total arrives: stays 330', () => {
    const { handles, setTotal } = mountHarness({ mode: 'RESERVED', payments: [row('300.00')] })
    setRows(handles, [row('330.00')])
    const before = handles.ctx?.values.payments
    setTotal(1100)
    expect(amounts(handles)).toEqual(['330.00'])
    expect(handles.ctx?.values.payments).toBe(before)
  })

  it('opening in RESERVED with the row at the full total: does not write', () => {
    const { handles } = mountHarness({ mode: 'RESERVED', payments: [row('1000.00')] })
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('a total that changes in PAID does not touch the rows', () => {
    const { handles, setTotal } = mountHarness()
    setTotal(1100)
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('a total that changes in RESERVED after the cashier edited the row: the edit stays', () => {
    const { handles, setTotal } = mountHarness()
    setMode(handles, 'RESERVED')
    setRows(handles, [row('450', 'CASH', 'row-1')])
    setTotal(1100)
    expect(amounts(handles)).toEqual(['450'])
  })
})

describe('useDepositPrefill: remount of the step', () => {
  it('remount in RESERVED with the deposit: does not write, adopts; then total 1000 -> 1100 gives 330', () => {
    const { handles, setTotal } = mountHarness()
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['300.00'])
    const rowsBefore = handles.ctx?.values.payments

    act(() => handles.hide())
    act(() => handles.show())
    expect(handles.ctx?.values.payments).toBe(rowsBefore)

    setTotal(1100)
    expect(amounts(handles)).toEqual(['330.00'])
  })

  it('remount with the row edited (450): not adopted, and the total change does not touch it', () => {
    const { handles, setTotal } = mountHarness()
    setMode(handles, 'RESERVED')
    setRows(handles, [row('450', 'CASH', 'row-1')])

    act(() => handles.hide())
    act(() => handles.show())
    setTotal(1100)
    expect(amounts(handles)).toEqual(['450'])
  })

  it('remount in RESERVED then leaving to Pagar: the adopted deposit goes back to the full total', () => {
    const { handles } = mountHarness()
    setMode(handles, 'RESERVED')
    act(() => handles.hide())
    act(() => handles.show())
    setMode(handles, 'PAID')
    expect(amounts(handles)).toEqual(['1000.00'])
  })
})

describe('useDepositPrefill: a full-total row in RESERVED ("Un solo método", payment-item.tsx)', () => {
  it('re-rendering does not write; back to Pagar does not touch it; back to Reservar swaps it for the deposit', () => {
    const { handles } = mountHarness()
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['300.00'])

    // "Un solo método" leaves one row at the full total, still in RESERVED
    const fullRow = [row('1000.00', 'CASH', 'single')]
    setRows(handles, fullRow)
    expect(handles.ctx?.values.payments).toBe(fullRow)

    setMode(handles, 'PAID')
    expect(amounts(handles)).toEqual(['1000.00'])
    expect(handles.ctx?.values.payments[0].id).toBe('single')

    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual(['300.00'])
  })
})

describe('useDepositPrefill: case B (no rows when entering "Reservar")', () => {
  it('does not write with zero rows; the automatic row that arrives (full total) becomes the deposit', () => {
    const { handles } = mountHarness({ payments: [] })
    setMode(handles, 'RESERVED')
    expect(amounts(handles)).toEqual([])

    setRows(handles, [row('1000.00', 'CASH', 'auto')])
    expect(amounts(handles)).toEqual(['300.00'])
  })

  it('the automatic row with surcharge becomes the deposit with surcharge', () => {
    const { handles } = mountHarness({ payments: [] })
    setMode(handles, 'RESERVED')
    setRows(handles, [row('1100.00', 'CARD', 'auto')])
    expect(amounts(handles)).toEqual(['330.00'])
  })

  it('a row that arrives at another amount is left alone, and a later full-total row is not swapped (mark off)', () => {
    const { handles } = mountHarness({ payments: [] })
    setMode(handles, 'RESERVED')
    setRows(handles, [row('450', 'CASH', 'x')])
    expect(amounts(handles)).toEqual(['450'])
    setRows(handles, [row('1000.00', 'CASH', 'y')])
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('leaving Reservar with no rows turns the mark off: a full-total row afterwards is not swapped', () => {
    const { handles } = mountHarness({ payments: [] })
    setMode(handles, 'RESERVED')
    setMode(handles, 'PAID')
    setRows(handles, [row('1000.00', 'CASH', 'auto')])
    expect(amounts(handles)).toEqual(['1000.00'])
  })

  it('page loaded in RESERVED with no rows (first run) also waits for the automatic row', () => {
    const { handles } = mountHarness({ mode: 'RESERVED', payments: [] })
    setRows(handles, [row('1000.00', 'CASH', 'auto')])
    expect(amounts(handles)).toEqual(['300.00'])
  })
})

describe('useDepositPrefill: order between the hook and the PRICES_CHANGED continuation (D16)', () => {
  // The continuation captured the old total (1000) and reads the rows in force when it runs.
  const continuation = (h: Handles, oldTotal: number, newTotal: number) =>
    act(() => {
      const current = h.ctx?.values.payments ?? []
      h.ctx?.setValues({ payments: resyncRowsAfterRefresh(current, oldTotal, newTotal, surchargeOf) })
    })

  it('hook first (330 written), continuation after: stays 330', () => {
    const { handles, setTotal } = mountHarness()
    setMode(handles, 'RESERVED')
    setTotal(1100)
    expect(amounts(handles)).toEqual(['330.00'])
    continuation(handles, 1000, 1100)
    expect(amounts(handles)).toEqual(['330.00'])
  })

  it('continuation first (rows still 300), hook after: ends at 330', () => {
    const { handles, setTotal } = mountHarness()
    setMode(handles, 'RESERVED')
    continuation(handles, 1000, 1100)
    expect(amounts(handles)).toEqual(['300.00'])
    setTotal(1100)
    expect(amounts(handles)).toEqual(['330.00'])
  })

  it('edited row (450), either order: stays 450', () => {
    const first = mountHarness()
    setMode(first.handles, 'RESERVED')
    setRows(first.handles, [row('450', 'CASH', 'row-1')])
    first.setTotal(1100)
    continuation(first.handles, 1000, 1100)
    expect(amounts(first.handles)).toEqual(['450'])
    cleanup()

    const second = mountHarness()
    setMode(second.handles, 'RESERVED')
    setRows(second.handles, [row('450', 'CASH', 'row-1')])
    continuation(second.handles, 1000, 1100)
    second.setTotal(1100)
    expect(amounts(second.handles)).toEqual(['450'])
  })

  it('PAID with the row at the old total: the continuation moves it to the new total, the hook does not interfere', () => {
    const { handles, setTotal } = mountHarness()
    setTotal(1100)
    continuation(handles, 1000, 1100)
    expect(amounts(handles)).toEqual(['1100.00'])
  })
})

describe('useSurchargedPaymentRows: singlePaymentRow(key, base)', () => {
  const methods = [
    { method: 'CASH', customKey: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0 },
    { method: 'CARD', customKey: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 10 },
  ] as unknown as BranchPaymentMethodRow[]

  function renderRows() {
    return renderHook(
      () => useSurchargedPaymentRows({ orderTotal: 1000, branchPaymentMethods: methods, modeRequiresPayment: true }),
      { wrapper: ({ children }) => <PosCheckoutProvider>{children}</PosCheckoutProvider> },
    )
  }

  it('without a base it covers the whole sale; a method without surcharge gets 1000.00', () => {
    const { result } = renderRows()
    expect(result.current.singlePaymentRow('CASH').amount).toBe('1000.00')
  })

  it('a method with surcharge adds it: 1000 -> 1100.00', () => {
    const { result } = renderRows()
    expect(result.current.singlePaymentRow('CARD').amount).toBe('1100.00')
  })

  it('with a base (the deposit): 300 -> 300.00 plain, 330.00 with the 10% surcharge', () => {
    const { result } = renderRows()
    expect(result.current.singlePaymentRow('CASH', 300).amount).toBe('300.00')
    expect(result.current.singlePaymentRow('CARD', 300).amount).toBe('330.00')
  })

  it('the row carries the method and a fresh id each time', () => {
    const { result } = renderRows()
    const a = result.current.singlePaymentRow('CARD', 300)
    const b = result.current.singlePaymentRow('CARD', 300)
    expect(a.method).toBe('CARD')
    expect(a.id).not.toBe(b.id)
  })
})
