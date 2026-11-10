import type { ValidatedPosPayment } from '@/features/sales/types/pos-order-rules.types'

/**
 * Label Custom Payments
 *
 * Puts on each payment of a custom "Otro" method the name it is saved with
 * (OrderPayment.methodLabel): the branch's own name for that customKey, which
 * the server trusts; only when the method is gone (an offline sale synced
 * after it was deleted) the name the POS showed. Payments without a key are
 * left as they are (sales-bajo-custom-method-surcharge.md, decision 4).
 */
export function labelCustomPayments<T extends Pick<ValidatedPosPayment, 'customKey' | 'customLabel'>>(
  payments: T[],
  branchMethods: Array<{ customKey?: string | null; label?: string | null }>,
): Array<T & { methodLabel?: string }> {
  return payments.map((p) => {
    if (!p.customKey) return p
    const label = branchMethods.find((m) => m.customKey === p.customKey)?.label?.trim() || p.customLabel?.trim()
    return label ? { ...p, methodLabel: label } : p
  })
}
