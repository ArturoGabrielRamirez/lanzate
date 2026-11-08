import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type {
  OfflineSaleWarning,
  ValidatedPosPayment,
  ValidatePosPaymentsInput,
  ValidatePosPaymentsResult,
} from '@/features/sales/types/pos-order-rules.types'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { netCents, surchargeCents } from '@/features/sales/utils/payment-surcharge'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

const MODES_WITH_PAYMENT = ['PAID', 'RESERVED', 'PREORDER']

/**
 * Validate POS Payments
 *
 * - UNPAID: payments are ignored.
 * - PAID: payments must cover the total (no payments → one CASH payment for the total).
 * - RESERVED / PREORDER: partial payments allowed, but never above the total.
 * - Payment-method surcharges (point 14): each row covers its amount minus its
 *   method's surcharge (netOfAmount) and keeps that surcharge as surchargeAmount.
 *   A custom "Otro" method surcharges its own (keyed by its customKey).
 *   `total` is the sale without surcharges; what covers it is the rows' net.
 * - Any excess must come from CASH rows: it is change. Non-cash rows are applied
 *   first; cash rows then cover what is left (first row first), are captured for
 *   what they cover plus its surcharge and keep { tendered, change } as metadata,
 *   so paidTotal never exceeds the total. A cash row fully returned is dropped.
 * - Offline replays never throw: shortfalls and non-cash excess become warnings.
 *
 * Compares in integer cents.
 */
export function validatePosPayments({
  checkoutMode,
  total,
  payments,
  offline,
  surcharges = {},
}: ValidatePosPaymentsInput): ValidatePosPaymentsResult {
  if (!MODES_WITH_PAYMENT.includes(checkoutMode)) return { payments: [], warnings: [], surchargeTotal: 0 }

  const totalCents = toCents(total)

  if (checkoutMode === 'PAID' && payments.length === 0) {
    const surcharge = surchargeCents(totalCents, surcharges.CASH)
    return {
      payments: [withSurcharge({ method: 'CASH', amount: fromCents(totalCents + surcharge) }, surcharge)],
      warnings: [],
      surchargeTotal: fromCents(surcharge),
    }
  }

  const warnings: OfflineSaleWarning[] = []
  const validated: Array<ValidatedPosPayment | null> = payments.map((p) => ({ ...p }))
  let surchargeTotalCents = 0

  // 1. Non-cash rows cover their net; their excess can't be given back
  let remaining = totalCents
  payments.forEach((p, index) => {
    if (p.method === 'CASH') return
    const amount = toCents(p.amount)
    const net = netCents(amount, surcharges[paymentMethodKey(p)])
    remaining -= net
    surchargeTotalCents += amount - net
    validated[index] = withSurcharge({ ...p }, amount - net)
  })

  if (remaining < 0) {
    const nonCashExcess = fromCents(-remaining)
    if (!offline) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_OVERPAID_NON_CASH, { excess: nonCashExcess })
    }
    warnings.push({ code: 'PAYMENT_OVER_NON_CASH', excess: nonCashExcess })
    remaining = 0
  }

  // 2. Cash rows cover what is left, in order; the rest of each row is change
  payments.forEach((p, index) => {
    if (p.method !== 'CASH') return
    const config = surcharges.CASH
    const tendered = toCents(p.amount)
    const covered = Math.min(remaining, netCents(tendered, config))
    const surcharge = surchargeCents(covered, config)
    const capturedCents = covered + surcharge
    const change = tendered - capturedCents
    remaining -= covered
    surchargeTotalCents += surcharge

    validated[index] =
      capturedCents === 0
        ? null
        : withSurcharge(
            {
              ...p,
              amount: fromCents(capturedCents),
              ...(change > 0 ? { metadata: { tendered: fromCents(tendered), change: fromCents(change) } } : {}),
            },
            surcharge,
          )
  })

  if (checkoutMode === 'PAID' && remaining > 0) {
    const missing = fromCents(remaining)
    if (!offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT, { missing })
    warnings.push({ code: 'PAYMENT_SHORT', missing })
  }

  return {
    payments: validated.filter((p): p is ValidatedPosPayment => p !== null),
    warnings,
    surchargeTotal: fromCents(surchargeTotalCents),
  }
}

function withSurcharge(payment: ValidatedPosPayment, surchargeCentsValue: number): ValidatedPosPayment {
  return surchargeCentsValue > 0 ? { ...payment, surchargeAmount: fromCents(surchargeCentsValue) } : payment
}

function toCents(amount: number): number {
  return Math.round(amount * 100 + 1e-6)
}

function fromCents(cents: number): number {
  return cents / 100
}
