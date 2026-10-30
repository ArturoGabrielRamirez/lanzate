/**
 * Batch Movement Planning Tests (point 11)
 *
 * Pure rules behind every sale deduction and every restock of lots:
 * - good lots first, nearest expiry first; held lots never; expired lots only
 *   after the good ones, oldest first;
 * - a cap on good lots so a POS sale never takes the units covering someone
 *   else's reservation;
 * - never all-or-nothing: what is missing is reported, not thrown;
 * - restock returns units to the lots they came from, nearest expiry first;
 * - sellable stock = stock − reserved − held − expired (expired only with
 *   confirmation, at the POS).
 */

import { describe, expect, it } from 'bun:test'

import { computeSellableStock, isBatchExpired, planBatchDeduction, planBatchRestock } from '@/features/product-expiry/utils/plan-batch-movements'

const TODAY = new Date('2026-10-26T15:00:00')
const day = (iso: string) => new Date(`${iso}T00:00:00`)

const good1 = { id: 'nov05', quantity: 2, expiryDate: day('2026-11-05'), holdStatus: null }
const good2 = { id: 'nov20', quantity: 3, expiryDate: day('2026-11-20'), holdStatus: null }
const expiredOld = { id: 'oct20', quantity: 1, expiryDate: day('2026-10-20'), holdStatus: null }
const expiredNew = { id: 'oct25', quantity: 2, expiryDate: day('2026-10-25'), holdStatus: null }
const held = { id: 'held', quantity: 4, expiryDate: day('2026-11-01'), holdStatus: 'PENDING_CREDIT' }

describe('isBatchExpired', () => {
  it('a lot expiring today is still good; yesterday is expired', () => {
    expect(isBatchExpired(day('2026-10-26'), TODAY)).toBe(false)
    expect(isBatchExpired(day('2026-10-25'), TODAY)).toBe(true)
  })
})

describe('planBatchDeduction', () => {
  it('takes good lots first, nearest expiry first, across lots', () => {
    const plan = planBatchDeduction({ batches: [good2, expiredOld, good1], quantity: 4, today: TODAY })
    expect(plan.allocations).toEqual([
      { batchId: 'nov05', quantity: 2, expired: false },
      { batchId: 'nov20', quantity: 2, expired: false },
    ])
    expect(plan.fromExpired).toBe(0)
    expect(plan.missing).toBe(0)
  })

  it('uses expired lots, oldest first, only after the good ones run out', () => {
    const plan = planBatchDeduction({ batches: [expiredNew, good1, expiredOld], quantity: 4, today: TODAY })
    expect(plan.allocations).toEqual([
      { batchId: 'nov05', quantity: 2, expired: false },
      { batchId: 'oct20', quantity: 1, expired: true },
      { batchId: 'oct25', quantity: 1, expired: true },
    ])
    expect(plan.fromExpired).toBe(2)
  })

  it('never touches held lots', () => {
    const plan = planBatchDeduction({ batches: [held, good1], quantity: 2, today: TODAY })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 2, expired: false }])
  })

  it('is not all-or-nothing: deducts what there is and reports what is missing', () => {
    const plan = planBatchDeduction({ batches: [good1, held], quantity: 5, today: TODAY })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 2, expired: false }])
    expect(plan.missing).toBe(3)
  })

  it('a good-lot cap keeps units for other reservations and falls to expired lots', () => {
    // 5 good units, 4 reserved by an online order → the POS can take 1 good unit
    const plan = planBatchDeduction({ batches: [good1, good2, expiredOld], quantity: 2, goodCap: 1, today: TODAY })
    expect(plan.allocations).toEqual([
      { batchId: 'nov05', quantity: 1, expired: false },
      { batchId: 'oct20', quantity: 1, expired: true },
    ])
    expect(plan.fromExpired).toBe(1)
  })

  it('skips empty lots', () => {
    const plan = planBatchDeduction({ batches: [{ ...good1, quantity: 0 }, good2], quantity: 1, today: TODAY })
    expect(plan.allocations).toEqual([{ batchId: 'nov20', quantity: 1, expired: false }])
  })

  it('takes stock without a lot after the good lots and before any expired one (M9)', () => {
    const plan = planBatchDeduction({ batches: [expiredOld, good1], quantity: 3, untracked: 2, today: TODAY })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 2, expired: false }])
    expect([plan.fromUntracked, plan.fromExpired, plan.missing]).toEqual([1, 0, 0])
  })

  it('reaches expired lots only once the stock without a lot runs out', () => {
    const plan = planBatchDeduction({ batches: [expiredOld, good1], quantity: 5, untracked: 2, today: TODAY })
    expect(plan.allocations).toEqual([
      { batchId: 'nov05', quantity: 2, expired: false },
      { batchId: 'oct20', quantity: 1, expired: true },
    ])
    expect([plan.fromUntracked, plan.fromExpired, plan.missing]).toEqual([2, 1, 0])
  })

  it('the good-unit cap covers stock without a lot too', () => {
    // 2 good + 2 without a lot, 3 of them covering a reservation → the sale may take 1
    const plan = planBatchDeduction({ batches: [good1, expiredOld], quantity: 2, goodCap: 1, untracked: 2, today: TODAY })
    expect(plan.allocations).toEqual([
      { batchId: 'nov05', quantity: 1, expired: false },
      { batchId: 'oct20', quantity: 1, expired: true },
    ])
    expect(plan.fromUntracked).toBe(0)
  })
})

describe('planBatchRestock', () => {
  it('a full return goes back exactly to each lot it came from', () => {
    const plan = planBatchRestock({
      consumed: [
        { batchId: 'nov20', quantity: 1, expiryDate: day('2026-11-20') },
        { batchId: 'nov05', quantity: 2, expiryDate: day('2026-11-05') },
      ],
      quantity: 3,
    })
    expect(plan.allocations).toEqual([
      { batchId: 'nov05', quantity: 2 },
      { batchId: 'nov20', quantity: 1 },
    ])
    expect(plan.unassigned).toBe(0)
  })

  it('a partial return from several lots goes to the nearest expiry first', () => {
    const plan = planBatchRestock({
      consumed: [
        { batchId: 'nov20', quantity: 1, expiryDate: day('2026-11-20') },
        { batchId: 'nov05', quantity: 2, expiryDate: day('2026-11-05') },
      ],
      quantity: 1,
    })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 1 }])
  })

  it('never returns more to a lot than it gave; the rest is reported', () => {
    const plan = planBatchRestock({ consumed: [{ batchId: 'nov05', quantity: 1, expiryDate: day('2026-11-05') }], quantity: 3 })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 1 }])
    expect(plan.unassigned).toBe(2)
  })
})

describe('computeSellableStock', () => {
  it('subtracts reservations, held and expired units', () => {
    expect(computeSellableStock({ stock: 12, reserved: 3, held: 4, expired: 2 })).toEqual({ available: 3, expired: 2 })
  })

  it('reservations eat good units first; expired stay sellable only with confirmation', () => {
    // 5 units: 3 good + 2 expired, 3 reserved online → 0 good left, 2 expired
    expect(computeSellableStock({ stock: 5, reserved: 3, held: 0, expired: 2 })).toEqual({ available: 0, expired: 2 })
  })

  it('never negative, even with drifted data', () => {
    expect(computeSellableStock({ stock: 1, reserved: 3, held: 0, expired: 2 })).toEqual({ available: 0, expired: 0 })
  })
})
