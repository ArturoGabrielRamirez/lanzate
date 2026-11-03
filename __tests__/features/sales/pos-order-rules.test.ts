/**
 * POS Order Rules Tests
 *
 * Pure rules the POS server applies when confirming a sale (point 4):
 * - validatePosPayments: payments must cover the total in a paid sale; only cash
 *   may exceed it (the excess is change, stored apart so paidTotal === total);
 *   partial payments allowed for deposits/pre-orders; offline replays never block,
 *   they record warnings instead.
 * - detectPriceChanges: compares what the cashier saw against what the server
 *   charges; a line that lost its campaign is reported as PROMO_ENDED.
 * - resolveOfflineMoment: validates the offline marker and decides the moment
 *   campaigns are evaluated at (72 h cap).
 * - checkPaymentMethodsAllowed: same enabled-methods rule as the POS screen.
 * - checkPayLaterAllowed: "Envíos/retiros sin pago" off → no UNPAID sale and no
 *   reservation without a seña; PREORDER never (M17).
 * - posOrderSchema: QUOTE (presupuesto) is no longer an accepted checkout mode.
 */

import { describe, expect, it } from 'bun:test'

import { ORDER_ERROR_MESSAGES, ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { ACCOUNT_PAYMENT_AVAILABLE } from '@/features/sales/constants/payment-methods'
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'
import { checkPayLaterAllowed } from '@/features/sales/utils/check-pay-later-allowed'
import { checkPaymentMethodsAllowed } from '@/features/sales/utils/check-payment-methods-allowed'
import { detectPriceChanges } from '@/features/sales/utils/detect-price-changes'
import { getCashChange } from '@/features/sales/utils/payment-metadata.utils'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { resolveOfflineMoment } from '@/features/sales/utils/resolve-offline-moment'
import { validatePosPayments } from '@/features/sales/utils/validate-pos-payments'

function expectPosError(fn: () => unknown, message: string) {
  try {
    fn()
  } catch (error) {
    expect(error).toBeInstanceOf(PosOrderError)
    expect((error as Error).message).toBe(message)
    return error as PosOrderError
  }
  throw new Error(`Expected PosOrderError ${message}`)
}

describe('validatePosPayments — paid sale', () => {
  it('accepts an exact payment', () => {
    const result = validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [{ method: 'CARD', amount: 800 }], offline: false })
    expect(result.payments).toEqual([{ method: 'CARD', amount: 800 }])
    expect(result.warnings).toEqual([])
  })

  it('creates a cash payment for the total when none is given', () => {
    const result = validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [], offline: false })
    expect(result.payments).toEqual([{ method: 'CASH', amount: 800 }])
  })

  it('rejects an insufficient payment', () => {
    const error = expectPosError(
      () => validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [{ method: 'CASH', amount: 700 }], offline: false }),
      ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT,
    )
    expect(error.messageValues).toEqual({ missing: 100 })
  })

  it('stores cash change apart', () => {
    const result = validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [{ method: 'CASH', amount: 1000 }], offline: false })
    expect(result.payments).toEqual([{ method: 'CASH', amount: 800, metadata: { tendered: 1000, change: 200 } }])
  })

  it('rejects overpaying with a card', () => {
    expectPosError(
      () => validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [{ method: 'CARD', amount: 1000 }], offline: false }),
      ORDER_ERROR_MESSAGES.PAYMENT_OVERPAID_NON_CASH,
    )
  })

  it('takes the change from the cash row in a mixed payment', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 800,
      payments: [{ method: 'CARD', amount: 500 }, { method: 'CASH', amount: 500 }],
      offline: false,
    })
    expect(result.payments).toEqual([
      { method: 'CARD', amount: 500 },
      { method: 'CASH', amount: 300, metadata: { tendered: 500, change: 200 } },
    ])
  })

  it('takes the change from the last cash row first', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 800,
      payments: [{ method: 'CASH', amount: 500 }, { method: 'CASH', amount: 500 }],
      offline: false,
    })
    expect(result.payments).toEqual([
      { method: 'CASH', amount: 500 },
      { method: 'CASH', amount: 300, metadata: { tendered: 500, change: 200 } },
    ])
  })

  it('drops a cash row fully returned as change', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 800,
      payments: [{ method: 'CARD', amount: 800 }, { method: 'CASH', amount: 200 }],
      offline: false,
    })
    expect(result.payments).toEqual([{ method: 'CARD', amount: 800 }])
  })

  it('works in cents (3 rows of $33.33 for $99.99)', () => {
    const result = validatePosPayments({
      checkoutMode: 'PAID',
      total: 99.99,
      payments: [{ method: 'CARD', amount: 33.33 }, { method: 'CARD', amount: 33.33 }, { method: 'CARD', amount: 33.33 }],
      offline: false,
    })
    expect(result.payments).toHaveLength(3)
  })
})

describe('validatePosPayments — deposits, pre-orders and unpaid', () => {
  it('allows a partial deposit', () => {
    const result = validatePosPayments({ checkoutMode: 'RESERVED', total: 800, payments: [{ method: 'CASH', amount: 200 }], offline: false })
    expect(result.payments).toEqual([{ method: 'CASH', amount: 200 }])
  })

  it('allows a deposit without payments', () => {
    expect(validatePosPayments({ checkoutMode: 'RESERVED', total: 800, payments: [], offline: false }).payments).toEqual([])
  })

  it('rejects a deposit overpaid with a card', () => {
    expectPosError(
      () => validatePosPayments({ checkoutMode: 'PREORDER', total: 800, payments: [{ method: 'CARD', amount: 900 }], offline: false }),
      ORDER_ERROR_MESSAGES.PAYMENT_OVERPAID_NON_CASH,
    )
  })

  it('ignores payments for unpaid sales', () => {
    expect(validatePosPayments({ checkoutMode: 'UNPAID', total: 800, payments: [{ method: 'CASH', amount: 800 }], offline: false }).payments).toEqual([])
  })
})

describe('validatePosPayments — offline replay', () => {
  it('records a warning instead of rejecting an insufficient payment', () => {
    const result = validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [{ method: 'CASH', amount: 700 }], offline: true })
    expect(result.payments).toEqual([{ method: 'CASH', amount: 700 }])
    expect(result.warnings).toEqual([{ code: 'PAYMENT_SHORT', missing: 100 }])
  })

  it('records a warning instead of rejecting a card overpayment', () => {
    const result = validatePosPayments({ checkoutMode: 'PAID', total: 800, payments: [{ method: 'CARD', amount: 1000 }], offline: true })
    expect(result.payments).toEqual([{ method: 'CARD', amount: 1000 }])
    expect(result.warnings).toEqual([{ code: 'PAYMENT_OVER_NON_CASH', excess: 200 }])
  })
})

describe('detectPriceChanges', () => {
  const line = { key: 'v1', productName: 'Remera básica', listPrice: 1000, effectivePrice: 1000, quantity: 1, saleEventIds: [] as string[] }

  it('reports nothing when the cashier sent no expectations', () => {
    expect(detectPriceChanges({ lines: [line], total: 1000 })).toEqual({ kind: null, differences: [] })
  })

  it('reports nothing when prices match', () => {
    expect(detectPriceChanges({ lines: [{ ...line, expectedUnitPrice: 1000 }], expectedTotal: 1000, total: 1000 }).kind).toBeNull()
  })

  it('reports PROMO_ENDED when a line lost the campaign the cashier saw', () => {
    const result = detectPriceChanges({ lines: [{ ...line, expectedUnitPrice: 800, expectedSaleEventIds: ['e-20'] }], expectedTotal: 800, total: 1000 })
    expect(result.kind).toBe('PROMO_ENDED')
    expect(result.differences).toEqual([{ key: 'v1', productName: 'Remera básica', expected: 800, charged: 1000 }])
  })

  it('reports PROMO_ENDED when one of two chained campaigns ended (D1)', () => {
    const result = detectPriceChanges({
      lines: [{ ...line, effectivePrice: 800, saleEventIds: ['e-20'], expectedUnitPrice: 720, expectedSaleEventIds: ['e-10', 'e-20'] }],
      expectedTotal: 720,
      total: 800,
    })
    expect(result.kind).toBe('PROMO_ENDED')
  })

  it('reports PRICES_CHANGED, not PROMO_ENDED, when a new campaign lowered the price', () => {
    const result = detectPriceChanges({
      lines: [{ ...line, effectivePrice: 720, saleEventIds: ['e-10', 'e-20'], expectedUnitPrice: 800, expectedSaleEventIds: ['e-20'] }],
      expectedTotal: 800,
      total: 720,
    })
    expect(result.kind).toBe('PRICES_CHANGED')
  })

  it('reports PRICES_CHANGED when the list price changed', () => {
    const result = detectPriceChanges({ lines: [{ ...line, listPrice: 1200, effectivePrice: 1200, expectedUnitPrice: 1000 }], total: 1200 })
    expect(result.kind).toBe('PRICES_CHANGED')
  })

  it('reports PRICES_CHANGED when only the total differs (tax or shipping changed)', () => {
    const result = detectPriceChanges({ lines: [{ ...line, expectedUnitPrice: 1000 }], expectedTotal: 1000, total: 1210 })
    expect(result.kind).toBe('PRICES_CHANGED')
  })
})

describe('resolveOfflineMoment', () => {
  const now = new Date('2026-10-25T12:00:00Z')

  it('is a normal sale without the marker', () => {
    expect(resolveOfflineMoment(undefined, now)).toEqual({
      offline: false, at: now, placedAt: now, queuedAt: null, tooOld: false, clockAheadAt: null,
    })
  })

  it('evaluates and dates the sale at the queued moment when it is recent', () => {
    const queued = new Date('2026-10-24T23:58:00Z')
    expect(resolveOfflineMoment(queued.toISOString(), now)).toEqual({
      offline: true, at: queued, placedAt: queued, queuedAt: queued, tooOld: false, clockAheadAt: null,
    })
  })

  it('evaluates and dates a marker older than 72 h at now, keeping the device moment (M7)', () => {
    const queued = new Date('2026-10-22T11:59:00Z')
    expect(resolveOfflineMoment(queued.toISOString(), now)).toEqual({
      offline: true, at: now, placedAt: now, queuedAt: queued, tooOld: true, clockAheadAt: null,
    })
  })

  it('takes a clock up to 5 minutes ahead as now', () => {
    expect(resolveOfflineMoment('2026-10-25T12:03:00Z', now)).toEqual({
      offline: true, at: now, placedAt: now, queuedAt: now, tooOld: false, clockAheadAt: null,
    })
  })

  it('flags a clock further ahead and dates the sale now (M7)', () => {
    const ahead = new Date('2026-10-25T12:10:00Z')
    expect(resolveOfflineMoment(ahead.toISOString(), now)).toEqual({
      offline: true, at: now, placedAt: now, queuedAt: null, tooOld: false, clockAheadAt: ahead,
    })
  })

  it('falls back to now for an invalid marker (the schema rejects it first)', () => {
    expect(resolveOfflineMoment('not-a-date', now)).toEqual({
      offline: true, at: now, placedAt: now, queuedAt: null, tooOld: false, clockAheadAt: null,
    })
  })
})

describe('checkPaymentMethodsAllowed', () => {
  const methods = [
    { method: 'CASH', isEnabled: true },
    { method: 'CARD', isEnabled: true },
    { method: 'ACCOUNT', isEnabled: true },
  ]

  it('accepts enabled methods', () => {
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'CASH' }], branchMethods: methods, fiadoEnabled: false, multiplePaymentsEnabled: false })).toBeNull()
  })

  it('rejects a disabled or unconfigured method', () => {
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'TRANSFER' }], branchMethods: methods, fiadoEnabled: false, multiplePaymentsEnabled: false })).toBe('TRANSFER')
  })

  it('rejects ACCOUNT when fiado is disabled', () => {
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'ACCOUNT' }], branchMethods: methods, fiadoEnabled: false, multiplePaymentsEnabled: false })).toBe('ACCOUNT')
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'ACCOUNT' }], branchMethods: methods, fiadoEnabled: true, multiplePaymentsEnabled: false }))
      .toBe(ACCOUNT_PAYMENT_AVAILABLE ? null : 'ACCOUNT')
  })

  it('rejects ACCOUNT even with fiado on while cuenta corriente is paused', () => {
    if (ACCOUNT_PAYMENT_AVAILABLE) return
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'ACCOUNT' }], branchMethods: methods, fiadoEnabled: true, multiplePaymentsEnabled: false })).toBe('ACCOUNT')
  })

  it('rejects several payments when multiple payments are disabled', () => {
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'CASH' }, { method: 'CARD' }], branchMethods: methods, fiadoEnabled: false, multiplePaymentsEnabled: false })).toBe('MULTIPLE')
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'CASH' }, { method: 'CARD' }], branchMethods: methods, fiadoEnabled: false, multiplePaymentsEnabled: true })).toBeNull()
  })

  it('rejects everything when the branch has no methods configured', () => {
    expect(checkPaymentMethodsAllowed({ payments: [{ method: 'CASH' }], branchMethods: [], fiadoEnabled: false, multiplePaymentsEnabled: false })).toBe('CASH')
  })
})

describe('checkPayLaterAllowed (M17)', () => {
  it('allows every mode but PREORDER while "pagar después" is on', () => {
    for (const checkoutMode of ['PAID', 'UNPAID', 'RESERVED'] as const) {
      expect(checkPayLaterAllowed({ checkoutMode, payments: [], payLaterEnabled: true, reservationsEnabled: true })).toBeNull()
    }
  })

  it('rejects PREORDER whatever the settings say', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'PREORDER', payments: [{ amount: 100 }], payLaterEnabled: true, reservationsEnabled: true })).toBe('PREORDER')
    expect(checkPayLaterAllowed({ checkoutMode: 'PREORDER', payments: [], payLaterEnabled: false, reservationsEnabled: false })).toBe('PREORDER')
  })

  it('rejects UNPAID while "pagar después" is off', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'UNPAID', payments: [], payLaterEnabled: false, reservationsEnabled: true })).toBe('UNPAID')
  })

  it('a reservation needs a seña while "pagar después" is off', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'RESERVED', payments: [], payLaterEnabled: false, reservationsEnabled: true })).toBe('RESERVED_WITHOUT_DEPOSIT')
    expect(checkPayLaterAllowed({ checkoutMode: 'RESERVED', payments: [{ amount: 0 }], payLaterEnabled: false, reservationsEnabled: true })).toBe('RESERVED_WITHOUT_DEPOSIT')
    expect(checkPayLaterAllowed({ checkoutMode: 'RESERVED', payments: [{ amount: 0.01 }], payLaterEnabled: false, reservationsEnabled: true })).toBeNull()
  })

  it('a paid sale is never affected', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'PAID', payments: [{ amount: 800 }], payLaterEnabled: false, reservationsEnabled: false })).toBeNull()
  })
})

describe('checkPayLaterAllowed — "Reservas" off (M17 resto)', () => {
  it('rejects RESERVED outright, with a seña or without one', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'RESERVED', payments: [], payLaterEnabled: true, reservationsEnabled: false })).toBe('RESERVED_DISABLED')
    expect(checkPayLaterAllowed({ checkoutMode: 'RESERVED', payments: [{ amount: 500 }], payLaterEnabled: true, reservationsEnabled: false })).toBe('RESERVED_DISABLED')
  })

  it('wins over "pagar después" being on: a seña does not save it', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'RESERVED', payments: [{ amount: 500 }], payLaterEnabled: true, reservationsEnabled: false })).toBe('RESERVED_DISABLED')
  })

  it('PREORDER is still checked first', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'PREORDER', payments: [], payLaterEnabled: true, reservationsEnabled: false })).toBe('PREORDER')
  })

  it('does not affect PAID or UNPAID', () => {
    expect(checkPayLaterAllowed({ checkoutMode: 'PAID', payments: [{ amount: 800 }], payLaterEnabled: true, reservationsEnabled: false })).toBeNull()
    expect(checkPayLaterAllowed({ checkoutMode: 'UNPAID', payments: [], payLaterEnabled: true, reservationsEnabled: false })).toBeNull()
  })
})

describe('getCashChange (receipt)', () => {
  it('reads the change stored apart on cash payments', () => {
    expect(getCashChange([{ method: 'CASH', amount: 800, metadata: { tendered: 1000, change: 200 } }], 800)).toBe(200)
  })

  it('derives the change for legacy sales (cash − total)', () => {
    expect(getCashChange([{ method: 'CASH', amount: 1000 }], 800)).toBe(200)
  })

  it('is 0 without cash change', () => {
    expect(getCashChange([{ method: 'CARD', amount: 800 }], 800)).toBe(0)
  })
})

describe('posOrderSchema — checkout mode', () => {
  it('rejects QUOTE, which the POS no longer offers', async () => {
    await expect(posOrderSchema.validateAt('checkoutMode', { checkoutMode: 'QUOTE' })).rejects.toThrow(
      ORDER_VALIDATION_MESSAGES.CHECKOUT_MODE_INVALID,
    )
    await expect(posOrderSchema.validateAt('checkoutMode', { checkoutMode: 'PAID' })).resolves.toBe('PAID')
  })
})
