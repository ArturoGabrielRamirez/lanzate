/**
 * Payment Surcharge Rule Tests (point 14)
 *
 * The single rule for payment-method surcharges ("+10% con tarjeta"), shared by
 * the POS screen, the POS server, the storefront and later payments:
 * - forward: what to charge with a method to cover a base amount;
 * - inverse: of an amount charged with a method, how much is surcharge;
 * - each method surcharges what it covers (mixed payments);
 * - validatePosPayments covers the sale with the amounts net of surcharges,
 *   cash change still kept apart; surchargeAmount only appears when > 0.
 */

import { describe, expect, it } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import {
  allocatePaymentSurcharges,
  buildSurchargeConfigs,
  netOfAmount,
  surchargeForBase,
} from '@/features/sales/utils/payment-surcharge'
import { validatePosPayments } from '@/features/sales/utils/validate-pos-payments'

const CARD_10 = { CARD: { type: 'PERCENTAGE' as const, value: 10 } }
const FIXED_50 = { TRANSFER: { type: 'FIXED' as const, value: 50 } }

describe('surchargeForBase / netOfAmount', () => {
  it('percentage: $1.000 with card at 10% → charge $1.100; $1.100 → $1.000 of base', () => {
    expect(surchargeForBase(1000, CARD_10.CARD)).toBe(100)
    expect(netOfAmount(1100, CARD_10.CARD)).toBe(1000)
  })

  it('rounds to cents and the two directions agree', () => {
    expect(surchargeForBase(333.33, CARD_10.CARD)).toBe(33.33)
    expect(netOfAmount(366.66, CARD_10.CARD)).toBe(333.33)
  })

  it('fixed: $50 on top, never more than the amount itself', () => {
    expect(surchargeForBase(1000, FIXED_50.TRANSFER)).toBe(50)
    expect(netOfAmount(1050, FIXED_50.TRANSFER)).toBe(1000)
    expect(netOfAmount(30, FIXED_50.TRANSFER)).toBe(0)
  })

  it('no config or a zero base means no surcharge', () => {
    expect(surchargeForBase(1000, null)).toBe(0)
    expect(surchargeForBase(0, CARD_10.CARD)).toBe(0)
    expect(netOfAmount(1000, null)).toBe(1000)
  })
})

describe('buildSurchargeConfigs', () => {
  // Custom "Otro" methods used to be skipped (the POS couldn't tell them apart);
  // now each one surcharges its own, keyed by its customKey
  // (sales-bajo-custom-method-surcharge.md)
  it('takes enabled methods with a surcharge, each custom method by its key; zero values and disabled ones are ignored', () => {
    const configs = buildSurchargeConfigs([
      { method: 'CARD', customKey: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 10 },
      { method: 'CASH', customKey: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0 },
      { method: 'OTHER', customKey: 'abc', isEnabled: true, surchargeType: 'FIXED', surchargeValue: 99 },
      { method: 'OTHER', customKey: 'def', isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 5 },
      { method: 'OTHER', customKey: 'ghi', isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0 },
      { method: 'OTHER', customKey: 'off', isEnabled: false, surchargeType: 'PERCENTAGE', surchargeValue: 30 },
      { method: 'TRANSFER', customKey: null, isEnabled: false, surchargeType: 'FIXED', surchargeValue: 20 },
    ])
    expect(configs).toEqual({
      CARD: { type: 'PERCENTAGE', value: 10 },
      abc: { type: 'FIXED', value: 99 },
      def: { type: 'PERCENTAGE', value: 5 },
    })
  })

  it('a standard "Otro" (old rows, no customKey) keeps the OTHER key', () => {
    const configs = buildSurchargeConfigs([
      { method: 'OTHER', customKey: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 3 },
    ])
    expect(configs).toEqual({ OTHER: { type: 'PERCENTAGE', value: 3 } })
  })
})

describe('custom "Otro" methods surcharge their own (sales-bajo-custom-method-surcharge.md)', () => {
  const CUSTOM = {
    'uala-key': { type: 'PERCENTAGE' as const, value: 10 },
    OTHER: { type: 'FIXED' as const, value: 7 },
  }

  it('the screen surcharges a custom row with its key, not with another method', () => {
    const result = allocatePaymentSurcharges({
      base: 1000,
      payments: [{ method: 'OTHER', customKey: 'uala-key', amount: 1100 }],
      surcharges: CUSTOM,
    })
    expect(result.surchargeTotal).toBe(100)
    expect(result.remainingBase).toBe(0)
  })

  it('a custom method without a surcharge of its own adds nothing (not the standard Otro one)', () => {
    const result = allocatePaymentSurcharges({
      base: 1000,
      payments: [{ method: 'OTHER', customKey: 'cheque-key', amount: 1000 }],
      surcharges: CUSTOM,
    })
    expect(result.surchargeTotal).toBe(0)
    expect(result.remainingBase).toBe(0)
  })

  it('an OTHER without a key uses the standard Otro', () => {
    const result = allocatePaymentSurcharges({ base: 1000, payments: [{ method: 'OTHER', amount: 1007 }], surcharges: CUSTOM })
    expect(result.surchargeTotal).toBe(7)
  })

  it('validatePosPayments: cash + a custom method, each with its own surcharge, key kept on the payment', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 1000,
      payments: [{ method: 'CASH', amount: 400 }, { method: 'OTHER', customKey: 'uala-key', customLabel: 'Ualá', amount: 660 }],
      offline: false,
      surcharges: CUSTOM,
    })
    expect(result.payments).toEqual([
      { method: 'CASH', amount: 400 },
      { method: 'OTHER', customKey: 'uala-key', customLabel: 'Ualá', amount: 660, surchargeAmount: 60 },
    ])
    expect(result.surchargeTotal).toBe(60)
  })

  it('validatePosPayments: a custom method whose surcharge is gone counts its whole amount (offline: warning)', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 1000,
      payments: [{ method: 'OTHER', customKey: 'deleted-key', amount: 1100 }],
      offline: true,
      surcharges: CUSTOM,
    })
    expect(result.surchargeTotal).toBe(0)
    expect(result.warnings).toEqual([{ code: 'PAYMENT_OVER_NON_CASH', excess: 100 }])
  })
})

describe('allocatePaymentSurcharges (what the POS screen shows)', () => {
  it('mixed: cash $400 + card $660 covers $1.000 with $60 surcharge', () => {
    const result = allocatePaymentSurcharges({
      base: 1000,
      payments: [{ method: 'CASH', amount: 400 }, { method: 'CARD', amount: 660 }],
      surcharges: CARD_10,
    })
    expect(result.surchargeTotal).toBe(60)
    expect(result.coveredBase).toBe(1000)
    expect(result.remainingBase).toBe(0)
    expect(result.rows.map((r) => r.surcharge)).toEqual([0, 60])
  })

  it('a card amount typed without the surcharge leaves the rest to collect', () => {
    const result = allocatePaymentSurcharges({ base: 1000, payments: [{ method: 'CARD', amount: 1000 }], surcharges: CARD_10 })
    expect(result.coveredBase).toBe(909.09)
    expect(result.remainingBase).toBe(90.91)
  })
})

describe('validatePosPayments with surcharges', () => {
  it('PAID with card at 10%: $1.100 covers $1.000, surcharge kept on the payment', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 1000,
      payments: [{ method: 'CARD', amount: 1100 }],
      offline: false,
      surcharges: CARD_10,
    })
    expect(result.payments).toEqual([{ method: 'CARD', amount: 1100, surchargeAmount: 100 }])
    expect(result.surchargeTotal).toBe(100)
  })

  it('PAID with card $1.000 does not cover the sale plus its surcharge', () => {
    expect(() =>
      validatePosPayments({ checkoutMode: 'PAID', total: 1000, payments: [{ method: 'CARD', amount: 1000 }], offline: false, surcharges: CARD_10 }),
    ).toThrow(ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT)
  })

  it('mixed with cash change: card $660 + cash $500 → cash captured $400, change $100', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 1000,
      payments: [{ method: 'CARD', amount: 660 }, { method: 'CASH', amount: 500 }],
      offline: false,
      surcharges: CARD_10,
    })
    expect(result.payments).toEqual([
      { method: 'CARD', amount: 660, surchargeAmount: 60 },
      { method: 'CASH', amount: 400, metadata: { tendered: 500, change: 100 } },
    ])
    expect(result.surchargeTotal).toBe(60)
  })

  it('a card above the sale plus its surcharge is rejected', () => {
    expect(() =>
      validatePosPayments({ checkoutMode: 'PAID', total: 1000, payments: [{ method: 'CARD', amount: 1200 }], offline: false, surcharges: CARD_10 }),
    ).toThrow(ORDER_ERROR_MESSAGES.PAYMENT_OVERPAID_NON_CASH)
  })

  it('without surcharges behaves exactly as before (cash change from the last row)', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 1000,
      payments: [{ method: 'CASH', amount: 600 }, { method: 'CASH', amount: 600 }],
      offline: false,
    })
    expect(result.payments).toEqual([
      { method: 'CASH', amount: 600 },
      { method: 'CASH', amount: 400, metadata: { tendered: 600, change: 200 } },
    ])
    expect(result.surchargeTotal).toBe(0)
  })
})
