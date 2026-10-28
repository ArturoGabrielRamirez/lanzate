/**
 * Payment Methods Label Tests (point 13)
 *
 * How the "Últimas ventas" drawer names the payments that stand on a sale.
 */

import { describe, expect, it } from 'bun:test'

import { describePaymentMethods } from '@/features/sales/utils/describe-payment-methods'

describe('describePaymentMethods', () => {
  it('no payment', () => {
    expect(describePaymentMethods([])).toEqual({ kind: 'none' })
  })

  it('one or two methods are named', () => {
    expect(describePaymentMethods(['CASH'])).toEqual({ kind: 'methods', methods: ['CASH'] })
    expect(describePaymentMethods(['CASH', 'CARD'])).toEqual({ kind: 'methods', methods: ['CASH', 'CARD'] })
  })

  it('three or more are "mixed"', () => {
    expect(describePaymentMethods(['CASH', 'CARD', 'TRANSFER'])).toEqual({ kind: 'mixed', count: 3 })
  })
})
