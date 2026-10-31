import type { CheckPayLaterAllowedInput, PayLaterViolation } from '@/features/sales/types/pos-order-rules.types'

/**
 * Check Pay Later Allowed
 *
 * Server-side twin of the POS screen rule for "Envíos/retiros sin pago"
 * (payLaterEnabled, M17):
 * - PREORDER is never sold from the POS (hidden on the screen: nothing resolves
 *   it when stock arrives — see ALL_CHECKOUT_MODES), whatever the setting says;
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
}: CheckPayLaterAllowedInput): PayLaterViolation {
  if (checkoutMode === 'PREORDER') return 'PREORDER'
  if (payLaterEnabled) return null
  if (checkoutMode === 'UNPAID') return 'UNPAID'
  if (checkoutMode === 'RESERVED' && !payments.some((p) => p.amount > 0)) return 'RESERVED_WITHOUT_DEPOSIT'
  return null
}
