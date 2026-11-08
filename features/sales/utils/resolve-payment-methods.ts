import { ACCOUNT_PAYMENT_AVAILABLE, ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods'
import type { CheckoutPaymentMethod, CheckoutPaymentRow, PaymentMethodKey } from '@/features/sales/types/checkout-form.types'
import { paymentMethodKey, splitPaymentMethodKey } from '@/features/sales/utils/payment-method-key'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

export { ALL_PAYMENT_METHODS }

/**
 * Returns the ordered list of payment choices to display in the POS checkout:
 * one key per enabled method (paymentMethodKey) — a custom "Otro" method by its
 * customKey, so two custom methods are two choices (sales-bajo-custom-method-surcharge.md).
 *
 * - `undefined` / `null` = fetch not yet completed → fallback to all six (avoids empty flash during load).
 * - `[]` = fetched, branch has no configured methods → returns empty (caller must block checkout).
 * - `[...rows]` = fetched, returns only enabled methods in order.
 */
export function resolvePaymentMethods(
  branchPaymentMethods?: BranchPaymentMethodRow[] | null,
  fiadoEnabled?: boolean | null
): PaymentMethodKey[] {
  let methods: PaymentMethodKey[]
  if (branchPaymentMethods == null) {
    methods = ALL_PAYMENT_METHODS
  } else if (branchPaymentMethods.length === 0) {
    return []
  } else {
    methods = branchPaymentMethods
      .filter((m) => m.isEnabled)
      .map((m) => paymentMethodKey(m))
  }
  if (!fiadoEnabled || !ACCOUNT_PAYMENT_AVAILABLE) {
    methods = methods.filter((m) => m !== 'ACCOUNT')
  }
  return methods
}

/**
 * Builds a label map for the payment choices (by key), preferring custom labels
 * from branch configuration when present, and falling back to a provided
 * default label map. Each custom method keeps its own name.
 */
export function resolveMethodLabels(
  methods: PaymentMethodKey[],
  defaultLabels: Record<string, string>,
  branchPaymentMethods?: BranchPaymentMethodRow[] | null
): Record<string, string> {
  const labels: Record<string, string> = { ...defaultLabels }

  if (branchPaymentMethods && branchPaymentMethods.length > 0) {
    for (const config of branchPaymentMethods) {
      if (config.label) {
        labels[paymentMethodKey(config)] = config.label
      }
    }
  }

  // A custom method without a name (shouldn't happen) still shows as "Otro"
  for (const key of methods) {
    if (!labels[key]) labels[key] = defaultLabels.OTHER ?? key
  }

  return labels
}

/**
 * What a payment row carries for a choice: the method, plus the custom
 * method's key and name when it is one. The name is only a fallback for the
 * server (an offline sale synced after the method was deleted).
 */
export function paymentRowMethod(
  key: PaymentMethodKey,
  branchPaymentMethods?: BranchPaymentMethodRow[] | null
): Pick<CheckoutPaymentRow, 'method' | 'customKey' | 'customLabel'> {
  const { method, customKey } = splitPaymentMethodKey(key, ALL_PAYMENT_METHODS)
  if (!customKey) return { method: method as CheckoutPaymentMethod, customKey: undefined, customLabel: undefined }
  const label = branchPaymentMethods?.find((m) => m.customKey === customKey)?.label ?? undefined
  return { method: 'OTHER', customKey, customLabel: label }
}
