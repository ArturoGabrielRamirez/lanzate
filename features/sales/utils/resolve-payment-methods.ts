/**
 * Resolve Payment Methods Utility
 *
 * Resolves the active payment method list from branch configuration.
 * When no branch payment methods are configured, falls back to all
 * six OrderPaymentMethod values so the POS remains fully functional.
 */

import { ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods'
import type { CheckoutPaymentMethod } from '@/features/sales/types/checkout-form.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

export { ALL_PAYMENT_METHODS }

/**
 * Returns the ordered list of payment method keys to display in the POS checkout.
 *
 * - If `branchPaymentMethods` is undefined or empty, returns all six methods (fallback).
 * - Otherwise, returns only the enabled methods in their original order.
 */
export function resolvePaymentMethods(
  branchPaymentMethods?: BranchPaymentMethodRow[]
): CheckoutPaymentMethod[] {
  if (!branchPaymentMethods || branchPaymentMethods.length === 0) {
    return ALL_PAYMENT_METHODS
  }
  return branchPaymentMethods
    .filter((m) => m.isEnabled)
    .map((m) => m.method as CheckoutPaymentMethod)
}

/**
 * Builds a label map for payment methods, preferring custom labels from branch
 * configuration when present, and falling back to a provided default label map.
 *
 * @param methods - The resolved list of payment method keys
 * @param defaultLabels - i18n-sourced default labels keyed by method
 * @param branchPaymentMethods - Optional branch config with custom labels
 */
export function resolveMethodLabels(
  methods: CheckoutPaymentMethod[],
  defaultLabels: Record<string, string>,
  branchPaymentMethods?: BranchPaymentMethodRow[]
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
