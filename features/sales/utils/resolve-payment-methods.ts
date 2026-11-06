import { ACCOUNT_PAYMENT_AVAILABLE, ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods'
import type { CheckoutPaymentMethod } from '@/features/sales/types/checkout-form.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

export { ALL_PAYMENT_METHODS }

/**
 * Returns the ordered list of payment method keys to display in the POS checkout.
 *
 * - `undefined` / `null` = fetch not yet completed → fallback to all six (avoids empty flash during load).
 * - `[]` = fetched, branch has no configured methods → returns empty (caller must block checkout).
 * - `[...rows]` = fetched, returns only enabled methods in order.
 */
export function resolvePaymentMethods(
  branchPaymentMethods?: BranchPaymentMethodRow[] | null,
  fiadoEnabled?: boolean | null
): CheckoutPaymentMethod[] {
  let methods: CheckoutPaymentMethod[]
  if (branchPaymentMethods == null) {
    methods = ALL_PAYMENT_METHODS
  } else if (branchPaymentMethods.length === 0) {
    return []
  } else {
    methods = branchPaymentMethods
      .filter((m) => m.isEnabled)
      .map((m) => m.method as CheckoutPaymentMethod)
  }
  if (!fiadoEnabled || !ACCOUNT_PAYMENT_AVAILABLE) {
    methods = methods.filter((m) => m !== 'ACCOUNT')
  }
  return methods
}

/**
 * Builds a label map for payment methods, preferring custom labels from branch
 * configuration when present, and falling back to a provided default label map.
 */
export function resolveMethodLabels(
  methods: CheckoutPaymentMethod[],
  defaultLabels: Record<string, string>,
  branchPaymentMethods?: BranchPaymentMethodRow[] | null
): Record<string, string> {
  const labels: Record<string, string> = { ...defaultLabels }

  if (branchPaymentMethods && branchPaymentMethods.length > 0) {
    for (const config of branchPaymentMethods) {
      if (config.label) {
        labels[config.method] = config.label
      }
    }
  }

  return labels
}
