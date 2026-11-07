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
 * - with the same expiry, lots go by receivedAt, then createdAt, then id, for
 *   sale and return alike (bajo de lotes: desempate);
 * - sellable stock = stock − reserved − held − expired (expired only with
 *   confirmation, at the POS).
 */

import { describe, expect, it } from 'bun:test'

import {
  compareBatchesForConsumption,
  computeSellableStock,
  isBatchExpired,
  planBatchDeduction,
  planBatchRestock,
} from '@/features/product-expiry/utils/plan-batch-movements'

const TODAY = new Date('2026-10-26T15:00:00')
const day = (iso: string) => new Date(`${iso}T00:00:00`)
const RECEIVED = day('2026-10-01')

// Lots received and loaded on the same day unless a test says otherwise
const lot = (
  id: string,
  quantity: number,
  expiry: string,
  { holdStatus = null, receivedAt = RECEIVED, createdAt = RECEIVED }: { holdStatus?: string | null; receivedAt?: Date; createdAt?: Date } = {}
) => ({ id, quantity, expiryDate: day(expiry), receivedAt, createdAt, holdStatus })
const consumedFrom = (batchId: string, quantity: number, expiry: string, { receivedAt = RECEIVED, createdAt = RECEIVED } = {}) => ({
  batchId,
  quantity,
  expiryDate: day(expiry),
  receivedAt,
  createdAt,
})

const good1 = lot('nov05', 2, '2026-11-05')
const good2 = lot('nov20', 3, '2026-11-20')
const expiredOld = lot('oct20', 1, '2026-10-20')
const expiredNew = lot('oct25', 2, '2026-10-25')
const held = lot('held', 4, '2026-11-01', { holdStatus: 'PENDING_CREDIT' })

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
      consumed: [consumedFrom('nov20', 1, '2026-11-20'), consumedFrom('nov05', 2, '2026-11-05')],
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
      consumed: [consumedFrom('nov20', 1, '2026-11-20'), consumedFrom('nov05', 2, '2026-11-05')],
      quantity: 1,
    })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 1 }])
  })

  it('never returns more to a lot than it gave; the rest is reported', () => {
    const plan = planBatchRestock({ consumed: [consumedFrom('nov05', 1, '2026-11-05')], quantity: 3 })
    expect(plan.allocations).toEqual([{ batchId: 'nov05', quantity: 1 }])
    expect(plan.unassigned).toBe(2)
  })
})

describe('same expiry: tie-break (bajo de lotes)', () => {
  // Two deliveries with the same printed expiry; "late" was received a week later
  const early = lot('zz-early', 2, '2026-11-10', { receivedAt: day('2026-10-01'), createdAt: day('2026-10-09') })
  const late = lot('aa-late', 3, '2026-11-10', { receivedAt: day('2026-10-08'), createdAt: day('2026-10-08') })

  it('expiry still comes first: a lot received earlier but expiring later goes second', () => {
    const receivedFirstExpiresLater = lot('a', 1, '2026-11-20', { receivedAt: day('2026-09-01') })
    const receivedLaterExpiresFirst = lot('b', 1, '2026-11-05', { receivedAt: day('2026-10-15') })
    expect(compareBatchesForConsumption(receivedLaterExpiresFirst, receivedFirstExpiresLater)).toBeLessThan(0)
    expect(compareBatchesForConsumption(receivedFirstExpiresLater, receivedLaterExpiresFirst)).toBeGreaterThan(0)
  })

  it('a sale takes the lot received first, whatever order the rows come in (even if it was loaded later)', () => {
    for (const batches of [[late, early], [early, late]]) {
      const plan = planBatchDeduction({ batches, quantity: 3, today: TODAY })
      expect(plan.allocations).toEqual([
        { batchId: 'zz-early', quantity: 2, expired: false },
        { batchId: 'aa-late', quantity: 1, expired: false },
      ])
    }
  })

  it('same expiry and same reception: the lot loaded first goes first', () => {
    const loadedFirst = lot('zz-loaded-first', 1, '2026-11-10', { createdAt: day('2026-10-02') })
    const loadedLater = lot('aa-loaded-later', 1, '2026-11-10', { createdAt: day('2026-10-03') })
    for (const batches of [[loadedLater, loadedFirst], [loadedFirst, loadedLater]]) {
      const plan = planBatchDeduction({ batches, quantity: 1, today: TODAY })
      expect(plan.allocations).toEqual([{ batchId: 'zz-loaded-first', quantity: 1, expired: false }])
    }
  })

  it('everything equal: the id decides, so the result never depends on row order', () => {
    const a = lot('lot-a', 1, '2026-11-10')
    const b = lot('lot-b', 1, '2026-11-10')
    for (const batches of [[b, a], [a, b]]) {
      const plan = planBatchDeduction({ batches, quantity: 1, today: TODAY })
      expect(plan.allocations).toEqual([{ batchId: 'lot-a', quantity: 1, expired: false }])
    }
  })

  it('two expired lots with the same date follow the same rule', () => {
    const expiredEarly = lot('zz-exp-early', 1, '2026-10-20', { receivedAt: day('2026-09-01') })
    const expiredLate = lot('aa-exp-late', 1, '2026-10-20', { receivedAt: day('2026-09-10') })
    for (const batches of [[expiredLate, expiredEarly], [expiredEarly, expiredLate]]) {
      const plan = planBatchDeduction({ batches, quantity: 1, today: TODAY })
      expect(plan.allocations).toEqual([{ batchId: 'zz-exp-early', quantity: 1, expired: true }])
    }
  })

  it('a partial return of a line that took from both goes back to the lot received first', () => {
    const fromEarly = consumedFrom('zz-early', 2, '2026-11-10', { receivedAt: day('2026-10-01'), createdAt: day('2026-10-09') })
    const fromLate = consumedFrom('aa-late', 1, '2026-11-10', { receivedAt: day('2026-10-08'), createdAt: day('2026-10-08') })
    for (const consumed of [[fromLate, fromEarly], [fromEarly, fromLate]]) {
      const plan = planBatchRestock({ consumed, quantity: 1 })
      expect(plan.allocations).toEqual([{ batchId: 'zz-early', quantity: 1 }])
    }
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
