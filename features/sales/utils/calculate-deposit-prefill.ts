import type { CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import type {
  BuildPaymentRow,
  CalculateDepositPrefillInput,
  DepositPrefillResult,
  ResyncOpeningPaymentRowOptions,
} from '@/features/sales/types/deposit-prefill.types'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { resyncSinglePaymentRow } from '@/features/sales/utils/resolve-pos-order-error'

/**
 * Calculate Deposit Prefill
 *
 * Pure rules of the default deposit ("Seña por defecto") in the POS checkout:
 * choosing "Reservar" proposes `total x percent / 100` in the payment row,
 * leaving it brings the full total back, and a total that changes re-proposes
 * the deposit. A row is only moved while it still holds what the hook proposed
 * (or the full total on the way in): a row the cashier edited, or several rows,
 * are never touched. Every comparison uses a 0.005 tolerance against the amount
 * with and without the row method's surcharge (one of the two is enough), because
 * the opening row of the POS is flat while the automatic row carries the surcharge.
 * Everything the rules write carries the surcharge (`buildRow`).
 */

const TOLERANCE = 0.005

/** Deposit of `total` at `percent` (clamped to 0-100, 2 decimals); `null` when there is none (percent <= 0 or deposit < 0.01). */
export function depositAmount(total: number, percent: number | undefined | null): number | null {
  if (percent == null || !Number.isFinite(percent) || percent <= 0) return null
  if (!Number.isFinite(total)) return null
  const clamped = Math.min(percent, 100)
  const deposit = Math.round(total * clamped) / 100
  return deposit >= 0.01 ? deposit : null
}

/** True when the row holds `base` of the sale, with or without its method's surcharge. */
function isRowAt(row: CheckoutPaymentRow, base: number, buildRow: BuildPaymentRow): boolean {
  const amount = parseFloat(row.amount) || 0
  const withSurcharge = parseFloat(buildRow(paymentMethodKey(row), base).amount)
  return Math.abs(amount - base) < TOLERANCE || Math.abs(amount - withSurcharge) < TOLERANCE
}

function rowFor(row: CheckoutPaymentRow, base: number, buildRow: BuildPaymentRow): CheckoutPaymentRow[] {
  return [buildRow(paymentMethodKey(row), base)]
}

export function calculateDepositPrefill(input: CalculateDepositPrefillInput): DepositPrefillResult | null {
  const { previousMode, mode, payments, total, previousTotal, percent, buildRow, lastProposal, pendingEntry } = input

  const finish = (next: DepositPrefillResult): DepositPrefillResult | null =>
    next.payments === null && next.lastProposal === lastProposal && next.pendingEntry === pendingEntry ? null : next

  const single = payments.length === 1 ? payments[0] : null

  // Not "Reservar": the mark is off; coming back from it, the row returns to the full total
  if (mode !== 'RESERVED') {
    if (previousMode === 'RESERVED' && lastProposal !== null && single && isRowAt(single, lastProposal, buildRow)) {
      return finish({ payments: rowFor(single, total, buildRow), lastProposal: null, pendingEntry: false })
    }
    return finish({ payments: null, lastProposal: null, pendingEntry: false })
  }

  const deposit = depositAmount(total, percent)
  // 0 % (or a deposit under 0.01): nothing to propose, the checkout stays as it is
  if (deposit === null) return finish({ payments: null, lastProposal: null, pendingEntry: false })

  // First run (mount or remount): never writes; adopts a row already at the deposit
  if (previousMode === null) {
    if (single && isRowAt(single, deposit, buildRow)) {
      return finish({ payments: null, lastProposal: deposit, pendingEntry: false })
    }
    return finish({ payments: null, lastProposal: null, pendingEntry: payments.length === 0 })
  }

  // Entering "Reservar"
  if (previousMode !== mode) {
    if (payments.length === 0) return finish({ payments: null, lastProposal: null, pendingEntry: true })
    if (single && isRowAt(single, deposit, buildRow)) {
      return finish({ payments: null, lastProposal: deposit, pendingEntry: false })
    }
    if (single && isRowAt(single, total, buildRow)) {
      return finish({ payments: rowFor(single, deposit, buildRow), lastProposal: deposit, pendingEntry: false })
    }
    return finish({ payments: null, lastProposal: null, pendingEntry: false })
  }

  // Entered with no rows: wait for the automatic row (a full-total row) and swap it
  if (pendingEntry) {
    if (payments.length === 0) return finish({ payments: null, lastProposal, pendingEntry: true })
    if (single && isRowAt(single, deposit, buildRow)) {
      return finish({ payments: null, lastProposal: deposit, pendingEntry: false })
    }
    if (single && isRowAt(single, total, buildRow)) {
      return finish({ payments: rowFor(single, deposit, buildRow), lastProposal: deposit, pendingEntry: false })
    }
    return finish({ payments: null, lastProposal, pendingEntry: false })
  }

  // The total changed while in "Reservar": re-propose only over the hook's own proposal
  const totalChanged = previousTotal !== null && Math.abs(previousTotal - total) >= TOLERANCE
  if (totalChanged && lastProposal !== null) {
    if (single && isRowAt(single, deposit, buildRow)) {
      // Already at the new deposit (the opening resync got there first): adopt it
      return finish({ payments: null, lastProposal: deposit, pendingEntry: false })
    }
    if (single && isRowAt(single, lastProposal, buildRow)) {
      return finish({ payments: rowFor(single, deposit, buildRow), lastProposal: deposit, pendingEntry: false })
    }
    // Edited by the cashier, or several rows: hands off, and stop proposing
    return finish({ payments: null, lastProposal: null, pendingEntry: false })
  }

  return null
}

/**
 * Resync Opening Payment Row
 *
 * Like `resyncSinglePaymentRow`, for the row `handleCheckout` opens the checkout
 * with. When the checkout opens in "Reservar" with a deposit, that row holds the
 * deposit of the old total: it moves to the deposit of the new total (never to
 * the full total) and only if it still held the old deposit. In any other case
 * it is exactly `resyncSinglePaymentRow`.
 */
export function resyncOpeningPaymentRow(
  payments: CheckoutPaymentRow[],
  previousTotal: number,
  newTotal: number,
  { mode, percent }: ResyncOpeningPaymentRowOptions,
): CheckoutPaymentRow[] {
  const previousDeposit = mode === 'RESERVED' ? depositAmount(previousTotal, percent) : null
  if (previousDeposit === null) return resyncSinglePaymentRow(payments, previousTotal, newTotal)

  if (payments.length !== 1) return payments
  const [row] = payments
  if (Math.abs((parseFloat(row.amount) || 0) - previousDeposit) >= TOLERANCE) return payments

  const newDeposit = depositAmount(newTotal, percent)
  if (newDeposit === null) return payments
  return [{ ...row, amount: newDeposit.toFixed(2) }]
}

/**
 * Resync Rows After Refresh
 *
 * What the checkout does with the payment rows after the server rejects a sale
 * with PRICES_CHANGED / PROMO_ENDED and the cart is re-priced. It takes the
 * rows in force NOW (not the ones captured when the sale was confirmed): a
 * deposit the prefill already re-proposed must not be overwritten with the old
 * one. Only a single row still holding the old total (plus its surcharge) moves.
 */
export function resyncRowsAfterRefresh(
  currentRows: CheckoutPaymentRow[],
  previousTotalWithSurcharge: number,
  newTotal: number,
  surchargeOf: (row: CheckoutPaymentRow, base: number) => number,
): CheckoutPaymentRow[] {
  const row = currentRows[0]
  const surcharge = row ? surchargeOf(row, newTotal) : 0
  return resyncSinglePaymentRow(currentRows, previousTotalWithSurcharge, newTotal + surcharge)
}
