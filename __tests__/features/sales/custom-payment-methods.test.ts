/**
 * Custom "Otro" Payment Methods Tests (sales-bajo-custom-method-surcharge.md)
 *
 * A custom method ("Ualá", "Cheque") is an OTHER with its own customKey. Pure
 * rules, no database:
 * - paymentMethodKey / splitPaymentMethodKey: a custom method goes by its key;
 * - the POS list shows each custom method on its own, with its own name;
 * - checkPaymentMethodsAllowed checks each custom method by its key, and an
 *   OTHER without a key only passes with a standard "Otro" (or offline);
 * - labelCustomPayments saves the branch's name, the POS one only as fallback;
 * - the sale schema only takes a customKey with OTHER;
 * - the order-detail dialogs take a custom key as their method.
 */

import { describe, expect, it } from 'bun:test'

import { ALL_PAYMENT_METHODS, MANUAL_PAYMENT_METHOD_VALUES } from '@/features/sales/constants/payment-methods'
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'
import { addOrderPaymentSchema, changeOrderPaymentMethodSchema } from '@/features/sales/schemas/order-management.schema'
import { checkPaymentMethodsAllowed } from '@/features/sales/utils/check-payment-methods-allowed'
import { labelCustomPayments } from '@/features/sales/utils/label-custom-payments'
import { paymentMethodKey, splitPaymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { paymentRowMethod, resolveMethodLabels, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

const UALA = 'uala-uuid'
const CHEQUE = 'cheque-uuid'

const rows = [
  { id: 'pm-1', method: 'CASH', customKey: null, label: null, isEnabled: true },
  { id: 'pm-2', method: 'OTHER', customKey: UALA, label: 'Ualá', isEnabled: true },
  { id: 'pm-3', method: 'OTHER', customKey: CHEQUE, label: 'Cheque', isEnabled: true },
] as unknown as BranchPaymentMethodRow[]

describe('paymentMethodKey / splitPaymentMethodKey', () => {
  it('a custom method goes by its key, a standard one by its method', () => {
    expect(paymentMethodKey({ method: 'OTHER', customKey: UALA })).toBe(UALA)
    expect(paymentMethodKey({ method: 'CASH', customKey: null })).toBe('CASH')
    expect(paymentMethodKey({ method: 'OTHER' })).toBe('OTHER')
  })

  it('splits a key back into method and custom key', () => {
    expect(splitPaymentMethodKey('CARD', ALL_PAYMENT_METHODS)).toEqual({ method: 'CARD' })
    expect(splitPaymentMethodKey('OTHER', ALL_PAYMENT_METHODS)).toEqual({ method: 'OTHER' })
    expect(splitPaymentMethodKey(UALA, ALL_PAYMENT_METHODS)).toEqual({ method: 'OTHER', customKey: UALA })
  })
})

describe('POS list: each custom method on its own', () => {
  it('two custom methods are two choices, with their own names', () => {
    const keys = resolvePaymentMethods(rows)
    expect(keys).toEqual(['CASH', UALA, CHEQUE])
    const labels = resolveMethodLabels(keys, { CASH: 'Efectivo', OTHER: 'Otro' }, rows)
    expect(labels[UALA]).toBe('Ualá')
    expect(labels[CHEQUE]).toBe('Cheque')
    expect(labels.CASH).toBe('Efectivo')
    // The generic OTHER label is not overwritten by the last custom one
    expect(labels.OTHER).toBe('Otro')
  })

  it('a custom method without a name shows as Otro', () => {
    const unnamed = [{ id: 'x', method: 'OTHER', customKey: 'k', label: null, isEnabled: true }] as unknown as BranchPaymentMethodRow[]
    expect(resolveMethodLabels(['k'], { OTHER: 'Otro' }, unnamed).k).toBe('Otro')
  })

  it('a row gets OTHER, the key and the name for a custom choice', () => {
    expect(paymentRowMethod(UALA, rows)).toEqual({ method: 'OTHER', customKey: UALA, customLabel: 'Ualá' })
    expect(paymentRowMethod('CASH', rows)).toEqual({ method: 'CASH', customKey: undefined, customLabel: undefined })
  })
})

describe('checkPaymentMethodsAllowed with custom methods', () => {
  const branchMethods = rows.map((r) => ({ method: r.method, customKey: r.customKey, label: r.label, isEnabled: r.isEnabled }))
  const base = { branchMethods, fiadoEnabled: false, multiplePaymentsEnabled: true }

  it('an enabled custom method passes by its key', () => {
    expect(checkPaymentMethodsAllowed({ ...base, payments: [{ method: 'OTHER', customKey: UALA }] })).toBeNull()
  })

  it('an unknown or deleted custom method fails with its name', () => {
    expect(checkPaymentMethodsAllowed({ ...base, payments: [{ method: 'OTHER', customKey: 'gone', customLabel: 'Cuenta DNI' }] })).toBe('Cuenta DNI')
    expect(checkPaymentMethodsAllowed({ ...base, payments: [{ method: 'OTHER', customKey: 'gone' }] })).toBe('OTHER')
  })

  it('a disabled custom method fails with the branch name', () => {
    const disabled = branchMethods.map((m) => (m.customKey === CHEQUE ? { ...m, isEnabled: false } : m))
    expect(checkPaymentMethodsAllowed({ ...base, branchMethods: disabled, payments: [{ method: 'OTHER', customKey: CHEQUE }] })).toBe('Cheque')
  })

  it('a customKey only goes with OTHER', () => {
    expect(checkPaymentMethodsAllowed({ ...base, payments: [{ method: 'CASH', customKey: UALA }] })).toBe('Ualá')
  })

  it('an OTHER without a key fails when the branch only has custom methods, unless offline', () => {
    expect(checkPaymentMethodsAllowed({ ...base, payments: [{ method: 'OTHER' }] })).toBe('OTHER')
    expect(checkPaymentMethodsAllowed({ ...base, payments: [{ method: 'OTHER' }], allowUnkeyedOther: true })).toBeNull()
  })

  it('an OTHER without a key passes with a standard "Otro" row', () => {
    const withStandard = [...branchMethods, { method: 'OTHER', customKey: null, label: null, isEnabled: true }]
    expect(checkPaymentMethodsAllowed({ ...base, branchMethods: withStandard, payments: [{ method: 'OTHER' }] })).toBeNull()
  })
})

describe('labelCustomPayments', () => {
  const branchMethods = [{ customKey: UALA, label: 'Ualá' }]

  it('saves the branch name, not the one the POS sent', () => {
    expect(labelCustomPayments([{ customKey: UALA, customLabel: 'Uala viejo' }], branchMethods)[0].methodLabel).toBe('Ualá')
  })

  it('keeps the POS name when the method is gone, and nothing without either', () => {
    expect(labelCustomPayments([{ customKey: 'gone', customLabel: 'Cheque' }], branchMethods)[0].methodLabel).toBe('Cheque')
    expect(labelCustomPayments([{ customKey: 'gone' }], branchMethods)[0].methodLabel).toBeUndefined()
  })

  it('leaves payments without a key alone', () => {
    const payment = { customKey: undefined, customLabel: undefined }
    expect(labelCustomPayments([payment], branchMethods)[0]).toBe(payment)
  })
})

describe('posOrderSchema — custom payment methods', () => {
  const sale = (payment: Record<string, unknown>) => ({
    storeId: 's', branchId: 'b', items: [{ variantId: 'v', quantity: 1 }], payments: [payment],
  })

  it('takes a customKey with OTHER', async () => {
    const ok = await posOrderSchema.validateAt('payments', sale({ method: 'OTHER', customKey: UALA, customLabel: 'Ualá', amount: 100 }))
    expect(ok?.[0]).toMatchObject({ customKey: UALA, customLabel: 'Ualá' })
  })

  it('rejects a customKey with another method', async () => {
    let failed = false
    try {
      await posOrderSchema.validateAt('payments', sale({ method: 'CARD', customKey: UALA, amount: 100 }))
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })
})

describe('order-detail dialogs take a custom key as their method', () => {
  it('Agregar pago: in-person methods and custom keys, not Mercado Pago', async () => {
    for (const method of [...MANUAL_PAYMENT_METHOD_VALUES, UALA]) {
      expect(await addOrderPaymentSchema.isValid({ amount: 100, method })).toBe(true)
    }
    expect(await addOrderPaymentSchema.isValid({ amount: 100, method: 'MERCADOPAGO' })).toBe(false)
  })

  it('Cambiar medio: changeable methods and custom keys', async () => {
    expect(await changeOrderPaymentMethodSchema.isValid({ method: 'MERCADOPAGO' })).toBe(true)
    expect(await changeOrderPaymentMethodSchema.isValid({ method: CHEQUE })).toBe(true)
    expect(await changeOrderPaymentMethodSchema.isValid({ method: '' })).toBe(false)
  })
})
