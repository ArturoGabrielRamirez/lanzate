import { ACCOUNT_PAYMENT_AVAILABLE } from '@/features/sales/constants/payment-methods'
import type { CheckPaymentMethodsAllowedInput } from '@/features/sales/types/pos-order-rules.types'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'

/**
 * Check Payment Methods Allowed
 *
 * Server-side twin of the POS screen rule (resolvePaymentMethods):
 * - only methods enabled for the branch (or the main branch) are allowed —
 *   a custom "Otro" method by its customKey, so each one is checked on its own
 *   (sales-bajo-custom-method-surcharge.md);
 * - an OTHER without a key only passes when the branch has a standard "Otro"
 *   (old rows), or when `allowUnkeyedOther` (offline sale queued before the key);
 * - a customKey only goes with OTHER;
 * - ACCOUNT (fiado) also requires fiadoEnabled — and is rejected outright while
 *   cuenta corriente is paused (ACCOUNT_PAYMENT_AVAILABLE);
 * - more than one payment requires multiplePaymentsEnabled.
 *
 * Returns the first offending method — its name when it is a custom method,
 * for the message — 'MULTIPLE' for a multiple-payments violation, or null
 * when everything is allowed.
 */
export function checkPaymentMethodsAllowed({
  payments,
  branchMethods,
  fiadoEnabled,
  multiplePaymentsEnabled,
  allowUnkeyedOther = false,
}: CheckPaymentMethodsAllowedInput): string | null {
  if (payments.length > 1 && !multiplePaymentsEnabled) return 'MULTIPLE'

  const enabled = new Set(branchMethods.filter((m) => m.isEnabled).map((m) => paymentMethodKey(m)))
  if (!fiadoEnabled || !ACCOUNT_PAYMENT_AVAILABLE) enabled.delete('ACCOUNT')

  const offending = payments.find((p) => {
    if (p.customKey) return p.method !== 'OTHER' || !enabled.has(p.customKey)
    if (p.method === 'OTHER' && allowUnkeyedOther) return false
    return !enabled.has(p.method)
  })
  if (!offending) return null
  if (!offending.customKey) return offending.method
  const row = branchMethods.find((m) => m.customKey === offending.customKey)
  return row?.label || offending.customLabel || offending.method
}
