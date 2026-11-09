import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'

/**
 * Which notice the checkout shows instead of a plain error:
 * - sessionExpiredGuest: the session closed; continue as a guest or sign in again;
 * - sessionExpiredAccountRequired: the session closed and the store asks for an account;
 * - accountRequired: a guest order was refused because the store asks for an account.
 */
export type CheckoutSessionOutcome = 'sessionExpiredGuest' | 'sessionExpiredAccountRequired' | 'accountRequired'

/**
 * Maps an order-creation error to the session notice it calls for, or null
 * for any other error (shown as today). `allowGuestCheckout` is what the page
 * read when it opened; if the owner turned it off since, the guest retry comes
 * back with GUEST_CHECKOUT_DISABLED and switches to accountRequired.
 */
export function resolveCheckoutSessionOutcome(
  message: string,
  { allowGuestCheckout }: { allowGuestCheckout: boolean }
): CheckoutSessionOutcome | null {
  if (message === GUEST_ORDER_ERROR_MESSAGES.SESSION_EXPIRED) {
    return allowGuestCheckout ? 'sessionExpiredGuest' : 'sessionExpiredAccountRequired'
  }
  if (message === GUEST_ORDER_ERROR_MESSAGES.GUEST_CHECKOUT_DISABLED) return 'accountRequired'
  return null
}
