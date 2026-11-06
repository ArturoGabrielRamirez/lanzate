import type { CheckPayLaterAllowedInput, PayLaterViolation } from '@/features/sales/types/pos-order-rules.types'

/**
 * Check Pay Later Allowed
 *
 * Server-side twin of the POS screen rules for "Pagar después" (payLaterEnabled)
 * and "Reservas" (reservationsEnabled, M17 resto). Only the POS calls this — the
 * storefront is never checked here, because every online order is RESERVED with
 * no seña by design (its own expiry handles that, block 3), not a cashier choice:
 * - PREORDER is never sold from the POS (hidden on the screen: nothing resolves
 *   it when stock arrives — see ALL_CHECKOUT_MODES), whatever the settings say;
 * - RESERVED is rejected outright, seña or not, while "Reservas" is off;
 * - UNPAID requires payLaterEnabled;
 * - RESERVED with no seña is a "pay later" that also holds stock (a POS
 *   reservation never expires), so it requires payLaterEnabled too.
 *
 * `payments` are the ones validatePosPayments kept: a cash row that covers
 * nothing doesn't count as a seña.
 */
export function checkPayLaterAllowed({
  checkoutMode,
  payments,
  payLaterEnabled,
  reservationsEnabled,
}: CheckPayLaterAllowedInput): PayLaterViolation {
  if (checkoutMode === 'PREORDER') return 'PREORDER'
  if (checkoutMode === 'RESERVED' && !reservationsEnabled) return 'RESERVED_DISABLED'
  if (payLaterEnabled) return null
  if (checkoutMode === 'UNPAID') return 'UNPAID'
  if (checkoutMode === 'RESERVED' && !payments.some((p) => p.amount > 0)) return 'RESERVED_WITHOUT_DEPOSIT'
  return null
}
