/**
 * Refund dialog math (sales-full-audit-2026-10-28.md, A1)
 *
 * The amount the dialog proposes for the picked units, how many units of a
 * line are already returned, and how the stepper text becomes quantities.
 */

import { describe, expect, it } from 'bun:test'

import type { OrderRefundLine } from '@/features/sales/types/order-detail.types'
import { computeRefundLineAmount } from '@/features/sales/utils/compute-refund-line-amount'
import { computeReturnedQuantities } from '@/features/sales/utils/compute-returned-quantities'
import {
  computeSuggestedRefundAmount,
  isFullRefundSelection,
  parseRefundSelection,
} from '@/features/sales/utils/refund-selection'

function line(overrides: Partial<OrderRefundLine> & { orderItemId: string }): OrderRefundLine {
  return {
    productId: 'p',
    productName: 'Producto',
    variantLabel: null,
    sku: null,
    quantity: 3,
    returnedQuantity: 0,
    lineTotal: 300,
    canReturnToStock: true,
    ...overrides,
  }
}

describe('computeRefundLineAmount', () => {
  it('prices units at the charged unit value and gives the exact line total for the whole line', () => {
    expect(computeRefundLineAmount(10, 3, 1)).toBe(3.33)
    expect(computeRefundLineAmount(10, 3, 2)).toBe(6.67)
    expect(computeRefundLineAmount(10, 3, 3)).toBe(10)
    expect(computeRefundLineAmount(10, 3, 0)).toBe(0)
  })
})

describe('computeReturnedQuantities', () => {
  it('takes the larger of recorded refund items and RETURN_RESTOCK movements per line', () => {
    const returned = computeReturnedQuantities(
      [{ orderItemId: 'a', quantity: 1 }, { orderItemId: 'a', quantity: 1 }, { orderItemId: 'b', quantity: 1 }],
      [{ orderItemId: 'a', quantityDelta: 1 }, { orderItemId: 'c', quantityDelta: 2 }, { orderItemId: null, quantityDelta: 5 }],
    )
    expect(returned.get('a')).toBe(2) // two refunds of 1, one of them restocked
    expect(returned.get('b')).toBe(1) // returned without restock
    expect(returned.get('c')).toBe(2) // old refund: only the movement exists
  })
})

describe('refund selection', () => {
  const lines = [
    line({ orderItemId: 'a', quantity: 3, lineTotal: 300 }),
    line({ orderItemId: 'b', quantity: 1, lineTotal: 250 }),
    line({ orderItemId: 'done', quantity: 2, returnedQuantity: 2, lineTotal: 100 }),
  ]

  it('clamps stepper text to 1…remaining and skips half-typed or fully returned lines', () => {
    expect(parseRefundSelection(lines, { a: '5', b: '', done: '1' })).toEqual([{ orderItemId: 'a', quantity: 3 }])
    expect(parseRefundSelection(lines, { a: '0' })).toEqual([])
  })

  it('suggests the picked units value, or the whole balance when nothing or everything is picked', () => {
    // 600 paid incl. 50 shipping: balance covers more than the lines
    expect(computeSuggestedRefundAmount(lines, [], 600)).toBe(600)
    expect(computeSuggestedRefundAmount(lines, [{ orderItemId: 'a', quantity: 1 }], 600)).toBe(100)
    const everything = [{ orderItemId: 'a', quantity: 3 }, { orderItemId: 'b', quantity: 1 }]
    expect(isFullRefundSelection(lines, everything)).toBe(true)
    expect(computeSuggestedRefundAmount(lines, everything, 600)).toBe(600)
  })

  it('never suggests more than the refundable balance', () => {
    expect(computeSuggestedRefundAmount(lines, [{ orderItemId: 'a', quantity: 2 }], 120)).toBe(120)
  })
})
