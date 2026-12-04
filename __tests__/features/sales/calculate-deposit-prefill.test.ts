/**
 * Calculate Deposit Prefill Tests (settings reorganization, stage 3)
 *
 * The pure rules of the default deposit ("Seña por defecto") of the POS checkout:
 * - depositAmount: percent clamped to 0-100, 2 decimals, null when there is none;
 * - calculateDepositPrefill: entering / leaving "Reservar", a total that changes,
 *   an edited row, several rows, surcharges, percent 0, the first run (remount),
 *   case B (entered with no rows, `pendingEntry`) and the 0.005 tolerance;
 * - resyncOpeningPaymentRow (case A): the opening row follows the deposit;
 * - resyncRowsAfterRefresh (3.4c): what the PRICES_CHANGED continuation does with
 *   the rows in force.
 */

import { describe, expect, it } from 'bun:test'

import type { CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import type { CalculateDepositPrefillInput } from '@/features/sales/types/deposit-prefill.types'
import {
  calculateDepositPrefill,
  depositAmount,
  resyncOpeningPaymentRow,
  resyncRowsAfterRefresh,
} from '@/features/sales/utils/calculate-deposit-prefill'
import { resyncSinglePaymentRow } from '@/features/sales/utils/resolve-pos-order-error'

// CARD carries a 10% surcharge, every other method none
const SURCHARGE_RATE: Record<string, number> = { CARD: 0.1 }

function buildRow(key: string, base: number): CheckoutPaymentRow {
  const amount = base * (1 + (SURCHARGE_RATE[key] ?? 0))
  return { id: `built-${key}`, method: key as CheckoutPaymentRow['method'], amount: amount.toFixed(2) }
}

function row(amount: string, method = 'CASH', id = 'row-1'): CheckoutPaymentRow {
  return { id, method: method as CheckoutPaymentRow['method'], amount }
}

function input(overrides: Partial<CalculateDepositPrefillInput> = {}): CalculateDepositPrefillInput {
  return {
    previousMode: 'PAID',
    mode: 'RESERVED',
    payments: [row('1000.00')],
    total: 1000,
    previousTotal: 1000,
    percent: 30,
    buildRow,
    lastProposal: null,
    pendingEntry: false,
    ...overrides,
  }
}

describe('depositAmount', () => {
  it('total x percent / 100 with 2 decimals', () => {
    expect(depositAmount(1000, 30)).toBe(300)
    expect(depositAmount(100, 33.333)).toBe(33.33)
    expect(depositAmount(1234.56, 25)).toBe(308.64)
  })

  it('percent 0, negative, undefined, null or not a number: no deposit', () => {
    expect(depositAmount(1000, 0)).toBeNull()
    expect(depositAmount(1000, -5)).toBeNull()
    expect(depositAmount(1000, undefined)).toBeNull()
    expect(depositAmount(1000, null)).toBeNull()
    expect(depositAmount(1000, Number.NaN)).toBeNull()
  })

  it('percent 100 is the whole total; above 100 is clamped to 100', () => {
    expect(depositAmount(1000, 100)).toBe(1000)
    expect(depositAmount(1000, 150)).toBe(1000)
  })

  it('a deposit under 0.01 is no deposit; exactly 0.01 is', () => {
    expect(depositAmount(0.4, 1)).toBeNull()
    expect(depositAmount(0.5, 1)).toBe(0.01)
    expect(depositAmount(1, 1)).toBe(0.01)
    expect(depositAmount(0, 30)).toBeNull()
  })

  it('a total that is not finite gives no deposit', () => {
    expect(depositAmount(Number.NaN, 30)).toBeNull()
    expect(depositAmount(Number.POSITIVE_INFINITY, 30)).toBeNull()
  })
})

describe('calculateDepositPrefill: entering and leaving "Reservar"', () => {
  it('entering with one row at the full total writes the deposit and remembers it', () => {
    const result = calculateDepositPrefill(input())
    expect(result?.payments).toHaveLength(1)
    expect(result?.payments?.[0].amount).toBe('300.00')
    expect(result?.lastProposal).toBe(300)
    expect(result?.pendingEntry).toBe(false)
  })

  it('leaving "Reservar" with the row still at the proposal brings back the full total', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', payments: [row('300.00')], lastProposal: 300 }),
    )
    expect(result?.payments?.[0].amount).toBe('1000.00')
    expect(result?.lastProposal).toBeNull()
    expect(result?.pendingEntry).toBe(false)
  })

  it('leaving to any non-RESERVED mode (UNPAID, PREORDER) behaves the same', () => {
    for (const mode of ['UNPAID', 'PREORDER'] as const) {
      const result = calculateDepositPrefill(
        input({ previousMode: 'RESERVED', mode, payments: [row('300.00')], lastProposal: 300 }),
      )
      expect(result?.payments?.[0].amount).toBe('1000.00')
    }
  })

  it('an edited row (450) is not touched when leaving, and the hook stops proposing', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', payments: [row('450.00')], lastProposal: 300 }),
    )
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBeNull()
  })

  it('entering with an edited row (450) writes nothing', () => {
    expect(calculateDepositPrefill(input({ payments: [row('450.00')] }))).toBeNull()
  })

  it('entering with several rows writes nothing', () => {
    expect(calculateDepositPrefill(input({ payments: [row('500.00', 'CASH', 'a'), row('500.00', 'CARD', 'b')] }))).toBeNull()
  })

  it('leaving with several rows writes nothing', () => {
    const result = calculateDepositPrefill(
      input({
        previousMode: 'RESERVED',
        mode: 'PAID',
        payments: [row('150.00', 'CASH', 'a'), row('150.00', 'CARD', 'b')],
        lastProposal: 300,
      }),
    )
    expect(result?.payments).toBeNull()
  })

  it('entering with a row already at the deposit adopts it without writing', () => {
    const result = calculateDepositPrefill(input({ payments: [row('300.00')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(300)
  })

  it('moving between modes that are not RESERVED changes nothing', () => {
    expect(calculateDepositPrefill(input({ previousMode: 'PAID', mode: 'UNPAID' }))).toBeNull()
  })

  it('the method of the row is kept when the deposit is written', () => {
    const result = calculateDepositPrefill(input({ payments: [row('1000.00', 'TRANSFER')] }))
    expect(result?.payments?.[0].method).toBe('TRANSFER')
  })
})

describe('calculateDepositPrefill: percent 0, 100 and out of range', () => {
  it('percent 0 or undefined: nothing changes', () => {
    expect(calculateDepositPrefill(input({ percent: 0 }))).toBeNull()
    expect(calculateDepositPrefill(input({ percent: undefined }))).toBeNull()
  })

  it('percent 0 after a proposal clears the memory, writes nothing', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', percent: 0, payments: [row('300.00')], lastProposal: 300, previousTotal: 1000, total: 1100 }),
    )
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBeNull()
  })

  it('percent 100: the deposit equals the total, the row is adopted (no write)', () => {
    const result = calculateDepositPrefill(input({ percent: 100 }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(1000)
  })

  it('percent 100: leaving writes the full total again', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', percent: 100, payments: [row('1000.00')], lastProposal: 1000 }),
    )
    expect(result?.payments?.[0].amount).toBe('1000.00')
    expect(result?.lastProposal).toBeNull()
  })

  it('percent 100: a total that changes moves the row to the new total', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', percent: 100, payments: [row('1000.00')], lastProposal: 1000, previousTotal: 1000, total: 1100 }),
    )
    expect(result?.payments?.[0].amount).toBe('1100.00')
    expect(result?.lastProposal).toBe(1100)
  })

  it('percent above 100 behaves as 100', () => {
    const result = calculateDepositPrefill(input({ percent: 250 }))
    expect(result?.lastProposal).toBe(1000)
  })
})

describe('calculateDepositPrefill: a total that changes while in "Reservar"', () => {
  const inReserved = (overrides: Partial<CalculateDepositPrefillInput>) =>
    input({ previousMode: 'RESERVED', previousTotal: 1000, total: 1100, lastProposal: 300, ...overrides })

  it('a row at the last proposal is re-proposed over the new total', () => {
    const result = calculateDepositPrefill(inReserved({ payments: [row('300.00')] }))
    expect(result?.payments?.[0].amount).toBe('330.00')
    expect(result?.lastProposal).toBe(330)
  })

  it('an edited row (450) is not touched and the hook stops proposing', () => {
    const result = calculateDepositPrefill(inReserved({ payments: [row('450.00')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBeNull()
  })

  it('several rows are not touched', () => {
    const result = calculateDepositPrefill(inReserved({ payments: [row('150.00', 'CASH', 'a'), row('150.00', 'CARD', 'b')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBeNull()
  })

  it('case A: a flat row already at the new deposit (330) is adopted, not written', () => {
    const result = calculateDepositPrefill(inReserved({ payments: [row('330.00')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(330)
  })

  it('after the hook stopped proposing (lastProposal null) a total change does nothing', () => {
    expect(calculateDepositPrefill(inReserved({ payments: [row('300.00')], lastProposal: null }))).toBeNull()
  })

  it('same total: nothing to do', () => {
    expect(calculateDepositPrefill(inReserved({ payments: [row('300.00')], total: 1000 }))).toBeNull()
  })

  it('a total that moves less than the tolerance is not a change', () => {
    expect(calculateDepositPrefill(inReserved({ payments: [row('300.00')], total: 1000.004 }))).toBeNull()
  })
})

describe('calculateDepositPrefill: first run (mount or remount)', () => {
  const firstRun = (overrides: Partial<CalculateDepositPrefillInput>) =>
    input({ previousMode: null, previousTotal: null, ...overrides })

  it('in RESERVED with the row at the deposit: never writes, adopts it', () => {
    const result = calculateDepositPrefill(firstRun({ payments: [row('300.00')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(300)
  })

  it('in RESERVED with the row at the full total: never writes (no entering happened)', () => {
    expect(calculateDepositPrefill(firstRun({ payments: [row('1000.00')] }))).toBeNull()
  })

  it('remount with an edited row (450): not adopted, not touched', () => {
    expect(calculateDepositPrefill(firstRun({ payments: [row('450.00')] }))).toBeNull()
  })

  it('in RESERVED with no rows: turns on pendingEntry, writes nothing', () => {
    const result = calculateDepositPrefill(firstRun({ payments: [] }))
    expect(result?.payments).toBeNull()
    expect(result?.pendingEntry).toBe(true)
  })

  it('in PAID: nothing', () => {
    expect(calculateDepositPrefill(firstRun({ mode: 'PAID' }))).toBeNull()
  })

  it('with percent 0: nothing', () => {
    expect(calculateDepositPrefill(firstRun({ percent: 0, payments: [row('300.00')] }))).toBeNull()
  })

  it('remount with an edited row, then the total changes: the edit survives (sequence)', () => {
    const afterMount = calculateDepositPrefill(firstRun({ payments: [row('450.00')] }))
    const lastProposal = afterMount?.lastProposal ?? null
    const afterTotal = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', previousTotal: 1000, total: 1100, payments: [row('450.00')], lastProposal }),
    )
    expect(afterTotal).toBeNull()
  })
})

describe('calculateDepositPrefill: case B (entered with no rows)', () => {
  it('entering with zero rows writes nothing and turns on pendingEntry', () => {
    const result = calculateDepositPrefill(input({ payments: [] }))
    expect(result?.payments).toBeNull()
    expect(result?.pendingEntry).toBe(true)
  })

  const waiting = (overrides: Partial<CalculateDepositPrefillInput>) =>
    input({ previousMode: 'RESERVED', pendingEntry: true, ...overrides })

  it('still no rows: keeps waiting (nothing changes)', () => {
    expect(calculateDepositPrefill(waiting({ payments: [] }))).toBeNull()
  })

  it('the automatic row (full total) arrives: replaced by the deposit and the mark goes off', () => {
    const result = calculateDepositPrefill(waiting({ payments: [row('1000.00')] }))
    expect(result?.payments?.[0].amount).toBe('300.00')
    expect(result?.lastProposal).toBe(300)
    expect(result?.pendingEntry).toBe(false)
  })

  it('a row that arrives at another amount (450) is not touched and the mark goes off', () => {
    const result = calculateDepositPrefill(waiting({ payments: [row('450.00')] }))
    expect(result?.payments).toBeNull()
    expect(result?.pendingEntry).toBe(false)
  })

  it('two rows arrive: not touched and the mark goes off', () => {
    const result = calculateDepositPrefill(waiting({ payments: [row('500.00', 'CASH', 'a'), row('500.00', 'CARD', 'b')] }))
    expect(result?.payments).toBeNull()
    expect(result?.pendingEntry).toBe(false)
  })

  it('a row that already is the deposit is adopted, mark off', () => {
    const result = calculateDepositPrefill(waiting({ payments: [row('300.00')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(300)
    expect(result?.pendingEntry).toBe(false)
  })

  it('leaving "Reservar" while waiting turns the mark off', () => {
    const result = calculateDepositPrefill(waiting({ mode: 'PAID', payments: [] }))
    expect(result?.pendingEntry).toBe(false)
    expect(result?.payments).toBeNull()
  })

  it('the automatic row with surcharge (total + surcharge) becomes the deposit with its surcharge', () => {
    const result = calculateDepositPrefill(waiting({ payments: [row('1100.00', 'CARD')] }))
    expect(result?.payments?.[0].amount).toBe('330.00')
    expect(result?.payments?.[0].method).toBe('CARD')
    expect(result?.lastProposal).toBe(300)
  })
})

describe('calculateDepositPrefill: surcharges', () => {
  it('entering with the automatic row of a surcharged method (1100) writes the deposit with surcharge (330)', () => {
    const result = calculateDepositPrefill(input({ payments: [row('1100.00', 'CARD')] }))
    expect(result?.payments?.[0].amount).toBe('330.00')
    expect(result?.lastProposal).toBe(300)
  })

  it('leaving with the surcharged deposit row (330) brings back the full total with surcharge (1100)', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', payments: [row('330.00', 'CARD')], lastProposal: 300 }),
    )
    expect(result?.payments?.[0].amount).toBe('1100.00')
  })

  it('first run with the flat opening row (300) of a surcharged method: adopted', () => {
    const result = calculateDepositPrefill(input({ previousMode: null, previousTotal: null, payments: [row('300.00', 'CARD')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(300)
  })

  it('first run with the surcharged deposit row (330): adopted too', () => {
    const result = calculateDepositPrefill(input({ previousMode: null, previousTotal: null, payments: [row('330.00', 'CARD')] }))
    expect(result?.lastProposal).toBe(300)
  })

  it('leaving with the flat opening row (300, surcharged method) still returns to the total with surcharge', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', payments: [row('300.00', 'CARD')], lastProposal: 300 }),
    )
    expect(result?.payments?.[0].amount).toBe('1100.00')
  })

  it('total change with the flat row (300, CARD) re-proposes with the new surcharge (330 -> 363)', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', payments: [row('300.00', 'CARD')], lastProposal: 300, previousTotal: 1000, total: 1100 }),
    )
    expect(result?.payments?.[0].amount).toBe('363.00')
    expect(result?.lastProposal).toBe(330)
  })

  it('a row with a surcharge that was edited (400 on CARD) is not touched', () => {
    expect(calculateDepositPrefill(input({ payments: [row('400.00', 'CARD')] }))).toBeNull()
  })
})

describe('calculateDepositPrefill: 0.005 tolerance', () => {
  it('a row 0.004 away from the full total counts as the full total (entering writes the deposit)', () => {
    const result = calculateDepositPrefill(input({ payments: [row('1000.004')] }))
    expect(result?.payments?.[0].amount).toBe('300.00')
  })

  it('a row 0.006 away from the full total does not (nothing written)', () => {
    expect(calculateDepositPrefill(input({ payments: [row('1000.006')] }))).toBeNull()
  })

  it('a row 0.004 away from the deposit is adopted when entering', () => {
    const result = calculateDepositPrefill(input({ payments: [row('300.004')] }))
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBe(300)
  })

  it('a row 0.006 away from the deposit is not adopted nor touched', () => {
    expect(calculateDepositPrefill(input({ payments: [row('300.006')] }))).toBeNull()
  })

  it('a row 0.004 away from the last proposal is moved when the total changes', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', payments: [row('300.004')], lastProposal: 300, previousTotal: 1000, total: 1100 }),
    )
    expect(result?.payments?.[0].amount).toBe('330.00')
  })

  it('a row 0.006 away from the last proposal is hands-off when the total changes', () => {
    const result = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', payments: [row('300.006')], lastProposal: 300, previousTotal: 1000, total: 1100 }),
    )
    expect(result?.payments).toBeNull()
    expect(result?.lastProposal).toBeNull()
  })

  it('leaving: 0.004 away from the proposal returns to the total; 0.006 does not', () => {
    const near = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', payments: [row('300.004')], lastProposal: 300 }),
    )
    expect(near?.payments?.[0].amount).toBe('1000.00')
    const far = calculateDepositPrefill(
      input({ previousMode: 'RESERVED', mode: 'PAID', payments: [row('300.006')], lastProposal: 300 }),
    )
    expect(far?.payments).toBeNull()
  })

  it('the tolerance also applies against the amount with surcharge (330.004 vs 330.00)', () => {
    const result = calculateDepositPrefill(input({ previousMode: null, previousTotal: null, payments: [row('330.004', 'CARD')] }))
    expect(result?.lastProposal).toBe(300)
    const far = calculateDepositPrefill(input({ previousMode: null, previousTotal: null, payments: [row('330.006', 'CARD')] }))
    expect(far).toBeNull()
  })
})

describe('resyncOpeningPaymentRow (case A)', () => {
  const reserved = { mode: 'RESERVED' as const, percent: 30 }

  it('moves the deposit of the old total to the deposit of the new one (300 -> 330)', () => {
    const [moved] = resyncOpeningPaymentRow([row('300.00')], 1000, 1100, reserved)
    expect(moved.amount).toBe('330.00')
    expect(moved.id).toBe('row-1')
    expect(moved.method).toBe('CASH')
  })

  it('does not move an edited deposit (450)', () => {
    const rows = [row('450.00')]
    expect(resyncOpeningPaymentRow(rows, 1000, 1100, reserved)).toBe(rows)
  })

  it('does not move a row still at the full total (it was not the deposit)', () => {
    const rows = [row('1000.00')]
    expect(resyncOpeningPaymentRow(rows, 1000, 1100, reserved)).toBe(rows)
  })

  it('does not move with several rows', () => {
    const rows = [row('150.00', 'CASH', 'a'), row('150.00', 'CARD', 'b')]
    expect(resyncOpeningPaymentRow(rows, 1000, 1100, reserved)).toBe(rows)
  })

  it('opening mode PAID: same result as resyncSinglePaymentRow', () => {
    const rows = [row('1000.00')]
    const result = resyncOpeningPaymentRow(rows, 1000, 1100, { mode: 'PAID', percent: 30 })
    expect(result).toEqual(resyncSinglePaymentRow(rows, 1000, 1100))
    expect(result[0].amount).toBe('1100.00')
  })

  it('percent 0 or undefined in RESERVED: same result as resyncSinglePaymentRow', () => {
    const rows = [row('1000.00')]
    for (const percent of [0, undefined]) {
      expect(resyncOpeningPaymentRow(rows, 1000, 1100, { mode: 'RESERVED', percent })).toEqual(
        resyncSinglePaymentRow(rows, 1000, 1100),
      )
    }
  })

  it('percent 100: the opening row follows the total', () => {
    const [moved] = resyncOpeningPaymentRow([row('1000.00')], 1000, 1100, { mode: 'RESERVED', percent: 100 })
    expect(moved.amount).toBe('1100.00')
  })

  it('0.004 away from the old deposit moves, 0.006 does not', () => {
    expect(resyncOpeningPaymentRow([row('300.004')], 1000, 1100, reserved)[0].amount).toBe('330.00')
    const far = [row('300.006')]
    expect(resyncOpeningPaymentRow(far, 1000, 1100, reserved)).toBe(far)
  })

  it('if the new deposit is under 0.01 the row stays', () => {
    const rows = [row('0.01')]
    expect(resyncOpeningPaymentRow(rows, 1, 0.4, { mode: 'RESERVED', percent: 1 })).toBe(rows)
  })
})

describe('resyncRowsAfterRefresh (PRICES_CHANGED continuation, 3.4c)', () => {
  const surchargeOf = (r: CheckoutPaymentRow, base: number) => (r.method === 'CARD' ? base * 0.1 : 0)

  it('with the rows in force (330, the hook already re-proposed): does not overwrite them', () => {
    const current = [row('330.00')]
    const result = resyncRowsAfterRefresh(current, 1000, 1100, surchargeOf)
    expect(result).toBe(current)
    expect(result[0].amount).toBe('330.00')
  })

  it('with the rows captured when the sale was confirmed (300): writing them would bring back the old deposit', () => {
    // This is what the continuation did before D16 (it wrote the captured rows): 300 comes out, 330 would be lost.
    const captured = [row('300.00')]
    const result = resyncRowsAfterRefresh(captured, 1000, 1100, surchargeOf)
    expect(result[0].amount).toBe('300.00')
  })

  it('a row still at the old total (mode PAID) moves to the new total, as before', () => {
    const result = resyncRowsAfterRefresh([row('1000.00')], 1000, 1100, surchargeOf)
    expect(result[0].amount).toBe('1100.00')
  })

  it('a surcharged method follows old total + surcharge to new total + surcharge (1100 -> 1320 for a new total of 1200)', () => {
    const result = resyncRowsAfterRefresh([row('1100.00', 'CARD')], 1100, 1200, surchargeOf)
    expect(result[0].amount).toBe('1320.00')
  })

  it('an edited row (450) stays', () => {
    const rows = [row('450.00')]
    expect(resyncRowsAfterRefresh(rows, 1000, 1100, surchargeOf)).toBe(rows)
  })

  it('several rows stay', () => {
    const rows = [row('500.00', 'CASH', 'a'), row('500.00', 'CARD', 'b')]
    expect(resyncRowsAfterRefresh(rows, 1000, 1100, surchargeOf)).toBe(rows)
  })

  it('no rows: returns the empty list', () => {
    const rows: CheckoutPaymentRow[] = []
    expect(resyncRowsAfterRefresh(rows, 1000, 1100, surchargeOf)).toBe(rows)
  })
})
