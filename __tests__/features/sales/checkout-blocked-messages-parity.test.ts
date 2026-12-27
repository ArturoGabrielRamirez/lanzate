/**
 * Texts of the checkout fix (offline stage 4): `offline.pos.mpOfflineShort` and `store.sales.pos.checkout.blocked.*`
 *
 * Same keys in Spanish and English, nothing empty, English really translated, and every reason the confirm button can give
 * (`blockedReasonKey` in pos-checkout-form-content) has its text: a missing key breaks the dialog at runtime, not at build.
 */

import { describe, expect, it } from 'bun:test'

import en from '@/messages/en.json'
import es from '@/messages/es.json'

const REASONS = ['customer', 'waitingMpQr', 'digitalEmail', 'deliveryAddress', 'deposit', 'payment']

describe('store.sales.pos.checkout.blocked', () => {
  const esBlocked = es.store.sales.pos.checkout.blocked as Record<string, string>
  const enBlocked = en.store.sales.pos.checkout.blocked as Record<string, string>

  it('has exactly the reasons the button can give, in both languages', () => {
    expect(Object.keys(esBlocked).sort()).toEqual([...REASONS].sort())
    expect(Object.keys(enBlocked).sort()).toEqual([...REASONS].sort())
  })

  it('has no empty text and the English is not a copy of the Spanish', () => {
    for (const key of REASONS) {
      expect(esBlocked[key].trim().length).toBeGreaterThan(0)
      expect(enBlocked[key].trim().length).toBeGreaterThan(0)
      expect(enBlocked[key]).not.toBe(esBlocked[key])
    }
  })

  it('no text carries a placeholder that the component does not pass', () => {
    for (const key of REASONS) {
      expect(esBlocked[key]).not.toMatch(/\{/)
      expect(enBlocked[key]).not.toMatch(/\{/)
    }
  })
})

describe('offline.pos.mpOfflineShort', () => {
  it('exists in both languages, is not empty and is translated', () => {
    expect(es.offline.pos.mpOfflineShort.trim().length).toBeGreaterThan(0)
    expect(en.offline.pos.mpOfflineShort.trim().length).toBeGreaterThan(0)
    expect(en.offline.pos.mpOfflineShort).not.toBe(es.offline.pos.mpOfflineShort)
  })

  it('is short (it is added to the "Pago" item description, a long text would overflow the dialog)', () => {
    expect(es.offline.pos.mpOfflineShort.length).toBeLessThanOrEqual(24)
    expect(en.offline.pos.mpOfflineShort.length).toBeLessThanOrEqual(24)
  })
})
