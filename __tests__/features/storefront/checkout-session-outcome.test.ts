/**
 * Which notice the checkout shows when the session closed or the store asks
 * for an account (sales-bajo-checkout-session-expired.md)
 *
 * The checkout decides at page load whether to buy signed in or as a guest.
 * When the signed-in action finds the session closed it answers
 * SESSION_EXPIRED; a guest order refused by "Compra sin cuenta" off answers
 * GUEST_CHECKOUT_DISABLED. Any other error stays a plain error.
 */

import { describe, expect, it } from 'bun:test'

import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { resolveCheckoutSessionOutcome } from '@/features/storefront/utils/checkout-session-outcome'

describe('resolveCheckoutSessionOutcome', () => {
  it('session closed, guests allowed: continue as a guest or sign in again', () => {
    expect(
      resolveCheckoutSessionOutcome(GUEST_ORDER_ERROR_MESSAGES.SESSION_EXPIRED, { allowGuestCheckout: true })
    ).toBe('sessionExpiredGuest')
  })

  it('session closed, store asks for an account: only sign in again', () => {
    expect(
      resolveCheckoutSessionOutcome(GUEST_ORDER_ERROR_MESSAGES.SESSION_EXPIRED, { allowGuestCheckout: false })
    ).toBe('sessionExpiredAccountRequired')
  })

  it('guest order refused (turned off meanwhile): account required, whatever the page read', () => {
    for (const allowGuestCheckout of [true, false]) {
      expect(
        resolveCheckoutSessionOutcome(GUEST_ORDER_ERROR_MESSAGES.GUEST_CHECKOUT_DISABLED, { allowGuestCheckout })
      ).toBe('accountRequired')
    }
  })

  it('any other error is not a session notice', () => {
    expect(resolveCheckoutSessionOutcome('errors.order.priceChanged', { allowGuestCheckout: true })).toBeNull()
    expect(
      resolveCheckoutSessionOutcome(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS, { allowGuestCheckout: true })
    ).toBeNull()
  })
})
