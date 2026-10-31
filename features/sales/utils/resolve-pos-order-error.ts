import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import type { PosOrderErrorAction } from '@/features/sales/types/pos-cart-pricing.types'

const REFRESH_PRICING_ERRORS: string[] = [ORDER_ERROR_MESSAGES.PROMO_ENDED, ORDER_ERROR_MESSAGES.PRICES_CHANGED]
const RELOAD_METHODS_ERRORS: string[] = [
  ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED,
  ORDER_ERROR_MESSAGES.MULTIPLE_PAYMENTS_NOT_ENABLED,
  // The screen had "pagar después" on from stale settings (M17)
  ORDER_ERROR_MESSAGES.PAY_LATER_NOT_ENABLED,
  ORDER_ERROR_MESSAGES.RESERVATION_DEPOSIT_REQUIRED,
  // The storefront showed a stale surcharge for the chosen method (M22)
  ORDER_ERROR_MESSAGES.SURCHARGE_CHANGED,
]

/**
 * Resolve POS Order Error Action
 *
 * What the POS screen does after the server rejects a sale (besides showing the
 * translated message and going back from the confirm view to the form):
 * - PROMO_ENDED / PRICES_CHANGED → re-price the cart from the server.
 * - Payment method / "pagar después" not enabled, or the surcharge changed →
 *   reload the branch payment methods and the checkout settings (one effect
 *   loads both).
 */
export function resolvePosOrderErrorAction(message: string | null | undefined): PosOrderErrorAction {
  return {
    refreshPricing: !!message && REFRESH_PRICING_ERRORS.includes(message),
    reloadPaymentMethods: !!message && RELOAD_METHODS_ERRORS.includes(message),
  }
}

/**
 * Resync Single Payment Row
 *
 * After prices change, a single payment row still holding the old total is moved
 * to the new total. Rows the cashier edited, or several rows, are left as they
 * are — the balance bar shows what is missing.
 */
export function resyncSinglePaymentRow(
  payments: CheckoutPaymentRow[],
  previousTotal: number,
  newTotal: number,
): CheckoutPaymentRow[] {
  if (payments.length !== 1) return payments

  const [row] = payments
  if (Math.abs((parseFloat(row.amount) || 0) - previousTotal) >= 0.005) return payments

  return [{ ...row, amount: newTotal.toFixed(2) }]
}
