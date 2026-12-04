import type { CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { paymentRowMethod, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

/**
 * Reconcile Payment Rows
 *
 * A row whose method is no longer offered (disabled, deleted custom method) moves to the first one
 * that is. The list only brings the enabled methods, so "not in the list" is what tells it.
 * Returns the new rows, or `null` if nothing has to change. Pure: it does not mutate, add or
 * remove rows, and it never touches an amount.
 */
export function reconcilePaymentRows(
  rows: CheckoutPaymentRow[],
  methods: BranchPaymentMethodRow[],
  fiadoEnabled: boolean | undefined,
): CheckoutPaymentRow[] | null {
  const offered = resolvePaymentMethods(methods, fiadoEnabled)
  if (offered.length === 0 || rows.every((row) => offered.includes(paymentMethodKey(row)))) return null
  return rows.map((row) =>
    offered.includes(paymentMethodKey(row)) ? row : { ...row, ...paymentRowMethod(offered[0], methods) },
  )
}
