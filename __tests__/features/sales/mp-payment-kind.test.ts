/**
 * Which Mercado Pago payments are "real" (sales-bajo-mp-payment-change.md)
 *
 * - isProviderBackedMpPayment decides changing the method and voiding: a
 *   Mercado Pago payment with a payment number, or tied to an MP charge (link
 *   or QR reference), is locked; one typed in by hand is not.
 * - isMpApiRefundablePayment decides the cancel warning and the money given
 *   back by hand: only a payment number goes back through the MP API.
 * Pure functions, no database.
 */

import { describe, expect, it } from 'bun:test'

import { isMpApiRefundablePayment, isProviderBackedMpPayment } from '@/features/sales/utils/mp-payment-kind'

describe('isProviderBackedMpPayment', () => {
  it('locks a Mercado Pago payment with a payment number', () => {
    expect(isProviderBackedMpPayment({ method: 'MERCADOPAGO', mpPaymentId: '123' })).toBe(true)
  })

  it('locks a Mercado Pago payment tied to a charge reference, even without a number', () => {
    expect(isProviderBackedMpPayment({ method: 'MERCADOPAGO', mpPaymentId: null, mpExternalReference: 'order-1' })).toBe(true)
  })

  it('locks a Mercado Pago payment tied to a preference (payment link)', () => {
    expect(isProviderBackedMpPayment({ method: 'MERCADOPAGO', mpPreferenceId: 'pref-1' })).toBe(true)
  })

  it('does not lock a Mercado Pago payment typed in by hand', () => {
    expect(isProviderBackedMpPayment({ method: 'MERCADOPAGO', mpPaymentId: null, mpExternalReference: null, mpPreferenceId: null })).toBe(false)
    expect(isProviderBackedMpPayment({ method: 'MERCADOPAGO' })).toBe(false)
  })

  it('treats empty strings as missing', () => {
    expect(isProviderBackedMpPayment({ method: 'MERCADOPAGO', mpPaymentId: '', mpExternalReference: '', mpPreferenceId: '' })).toBe(false)
  })

  it('never locks another method, whatever MP fields it carries', () => {
    for (const method of ['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT']) {
      expect(isProviderBackedMpPayment({ method })).toBe(false)
      expect(isProviderBackedMpPayment({ method, mpPaymentId: '123', mpExternalReference: 'ref', mpPreferenceId: 'pref' })).toBe(false)
    }
  })
})

describe('isMpApiRefundablePayment', () => {
  it('goes through the MP API only with a payment number', () => {
    expect(isMpApiRefundablePayment({ method: 'MERCADOPAGO', mpPaymentId: '123' })).toBe(true)
  })

  it('a Mercado Pago payment typed in by hand is given back by hand', () => {
    expect(isMpApiRefundablePayment({ method: 'MERCADOPAGO', mpPaymentId: null })).toBe(false)
    expect(isMpApiRefundablePayment({ method: 'MERCADOPAGO' })).toBe(false)
  })

  it('a reference without a number is not enough for the API', () => {
    const payment = { method: 'MERCADOPAGO', mpPaymentId: null, mpExternalReference: 'order-1' }
    expect(isMpApiRefundablePayment(payment)).toBe(false)
  })

  it('another method is never refunded through the MP API', () => {
    expect(isMpApiRefundablePayment({ method: 'TRANSFER', mpPaymentId: '123' })).toBe(false)
    expect(isMpApiRefundablePayment({ method: 'CASH' })).toBe(false)
  })
})
