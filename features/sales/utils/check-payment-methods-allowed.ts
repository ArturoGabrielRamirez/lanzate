import { ACCOUNT_PAYMENT_AVAILABLE } from '@/features/sales/constants/payment-methods'
import type { CheckPaymentMethodsAllowedInput } from '@/features/sales/types/pos-order-rules.types'

/**
 * Check Payment Methods Allowed
 *
 * Server-side twin of the POS screen rule (resolvePaymentMethods):
 * - only methods enabled for the branch (or the main branch) are allowed;
 * - ACCOUNT (fiado) also requires fiadoEnabled — and is rejected outright while
 *   cuenta corriente is paused (ACCOUNT_PAYMENT_AVAILABLE);
 * - more than one payment requires multiplePaymentsEnabled.
 *
 * Returns the first offending method, 'MULTIPLE' for a multiple-payments
 * violation, or null when everything is allowed.
 */
export function checkPaymentMethodsAllowed({
  payments,
  branchMethods,
  fiadoEnabled,
  multiplePaymentsEnabled,
}: CheckPaymentMethodsAllowedInput): string | null {
  if (payments.length > 1 && !multiplePaymentsEnabled) return 'MULTIPLE'

  const enabled = new Set(branchMethods.filter((m) => m.isEnabled).map((m) => m.method))
  if (!fiadoEnabled || !ACCOUNT_PAYMENT_AVAILABLE) enabled.delete('ACCOUNT')

  const offending = payments.find((p) => !enabled.has(p.method))
  return offending ? offending.method : null
}
