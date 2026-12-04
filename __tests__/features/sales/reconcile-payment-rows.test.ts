/**
 * reconcilePaymentRows (fast-load stage 9b, spec 4.7, D22/D24): a payment row whose method is no longer
 * offered moves to the first one that is. Pure: it changes only the method (never the id or the amount),
 * does not add or remove rows, does not mutate, and returns `null` when nothing has to change.
 */

import { describe, expect, it } from 'bun:test'

import type { CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import { reconcilePaymentRows } from '@/features/sales/utils/reconcile-payment-rows'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

function method(name: string, extra: Partial<BranchPaymentMethodRow> = {}): BranchPaymentMethodRow {
  return { id: name, method: name, customKey: null, label: null, isEnabled: true, ...extra } as unknown as BranchPaymentMethodRow
}
const custom = (customKey: string, label: string, isEnabled = true) => method('OTHER', { id: customKey, customKey, label, isEnabled })

function row(method: string, amount = '1000.00', id = 'row-1', extra: Partial<CheckoutPaymentRow> = {}): CheckoutPaymentRow {
  return { id, method, amount, ...extra } as CheckoutPaymentRow
}

describe('reconcilePaymentRows: nothing to change', () => {
  it('every row\'s method is offered: null', () => {
    expect(reconcilePaymentRows([row('CASH')], [method('CASH'), method('CARD')], false)).toBeNull()
  })

  it('idempotent: applying the result again gives null (no loop)', () => {
    const methods = [method('CARD'), method('TRANSFER')]
    const first = reconcilePaymentRows([row('CASH')], methods, false)
    expect(first).not.toBeNull()
    expect(reconcilePaymentRows(first!, methods, false)).toBeNull()
  })

  it('an empty list (the branch has no methods): null, the charge is blocked elsewhere', () => {
    expect(reconcilePaymentRows([row('CASH')], [], false)).toBeNull()
  })

  it('no rows: null', () => {
    expect(reconcilePaymentRows([], [method('CARD')], false)).toBeNull()
  })

  it('a list with no enabled method: null (nothing to move to)', () => {
    expect(reconcilePaymentRows([row('CASH')], [method('CASH', { isEnabled: false })], false)).toBeNull()
  })
})

describe('reconcilePaymentRows: a method that is no longer offered', () => {
  it('moves to the first offered, keeping the id and the amount (only the method changes)', () => {
    const rows = [row('CASH', '300.00', 'row-7')]
    const next = reconcilePaymentRows(rows, [method('CARD'), method('TRANSFER')], false)

    expect(next).toEqual([{ id: 'row-7', method: 'CARD', amount: '300.00', customKey: undefined, customLabel: undefined }])
  })

  it('a disabled method counts as not offered', () => {
    const next = reconcilePaymentRows([row('CASH')], [method('CASH', { isEnabled: false }), method('TRANSFER')], false)
    expect(next?.[0].method).toBe('TRANSFER')
  })

  it('does not mutate the rows it receives (frozen) and adds or removes none', () => {
    const rows = Object.freeze([Object.freeze(row('CASH', '10.00', 'a')), Object.freeze(row('CARD', '20.00', 'b'))]) as unknown as CheckoutPaymentRow[]
    const next = reconcilePaymentRows(rows, [method('TRANSFER'), method('CARD')], false)

    expect(next).toHaveLength(2)
    expect(rows[0].method).toBe('CASH')
    expect(next?.map((r) => r.id)).toEqual(['a', 'b'])
    expect(next?.map((r) => r.amount)).toEqual(['10.00', '20.00'])
  })

  it('only the rows that are not offered change; the others keep their reference', () => {
    const offered = row('CARD', '20.00', 'b')
    const next = reconcilePaymentRows([row('CASH', '10.00', 'a'), offered], [method('CARD'), method('TRANSFER')], false)

    expect(next?.[0].method).toBe('CARD')
    expect(next?.[1]).toBe(offered)
  })

  it('two rows that are not offered both go to the first offered, each keeping its own id and amount', () => {
    const next = reconcilePaymentRows([row('CASH', '10.00', 'a'), row('MERCADOPAGO', '20.00', 'b')], [method('TRANSFER')], false)

    expect(next?.map((r) => [r.id, r.method, r.amount])).toEqual([
      ['a', 'TRANSFER', '10.00'],
      ['b', 'TRANSFER', '20.00'],
    ])
  })

  it('the first offered keeps the list\'s order (not the alphabet)', () => {
    const next = reconcilePaymentRows([row('CASH')], [method('TRANSFER'), method('CARD')], false)
    expect(next?.[0].method).toBe('TRANSFER')
  })
})

describe('reconcilePaymentRows: custom methods', () => {
  it('a row with a custom method that was deleted moves to the first offered and drops its custom key', () => {
    const next = reconcilePaymentRows([row('OTHER', '5.00', 'a', { customKey: 'gone', customLabel: 'Vale' })], [method('CARD')], false)

    expect(next?.[0]).toMatchObject({ id: 'a', method: 'CARD', amount: '5.00' })
    expect(next?.[0].customKey).toBeUndefined()
    expect(next?.[0].customLabel).toBeUndefined()
  })

  it('a custom method that is still offered stays', () => {
    expect(reconcilePaymentRows([row('OTHER', '5.00', 'a', { customKey: 'k1' })], [method('CARD'), custom('k1', 'Vale')], false)).toBeNull()
  })

  it('when the first offered is a custom method the row takes its key and name', () => {
    const next = reconcilePaymentRows([row('CASH')], [custom('k1', 'Billetera'), method('CARD')], false)

    expect(next?.[0]).toMatchObject({ method: 'OTHER', customKey: 'k1', customLabel: 'Billetera' })
    // And it is stable: the new row is offered
    expect(reconcilePaymentRows(next!, [custom('k1', 'Billetera'), method('CARD')], false)).toBeNull()
  })

  it('a disabled custom method is not offered: its row moves', () => {
    const next = reconcilePaymentRows([row('OTHER', '5.00', 'a', { customKey: 'k1' })], [custom('k1', 'Vale', false), method('CARD')], false)
    expect(next?.[0].method).toBe('CARD')
  })

  it('two custom methods are two choices: the row of the one that was removed moves, the other stays', () => {
    const rows = [row('OTHER', '1.00', 'a', { customKey: 'k1' }), row('OTHER', '2.00', 'b', { customKey: 'k2' })]
    const next = reconcilePaymentRows(rows, [method('CARD'), custom('k2', 'Dos')], false)

    expect(next?.[0].method).toBe('CARD')
    expect(next?.[1]).toBe(rows[1])
  })
})

describe('reconcilePaymentRows: fiado (ACCOUNT)', () => {
  // ACCOUNT_PAYMENT_AVAILABLE is false in the app (paused), so ACCOUNT is never offered, whatever `fiadoEnabled` says
  it.each([true, false, undefined])('a row with ACCOUNT moves to the first offered (fiadoEnabled = %s)', (fiado) => {
    const next = reconcilePaymentRows([row('ACCOUNT', '9.00', 'a')], [method('CASH'), method('ACCOUNT')], fiado)

    expect(next?.[0]).toMatchObject({ id: 'a', method: 'CASH', amount: '9.00' })
  })
})
