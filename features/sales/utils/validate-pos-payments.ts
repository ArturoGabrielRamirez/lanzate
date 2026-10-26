import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type {
  OfflineSaleWarning,
  ValidatedPosPayment,
  ValidatePosPaymentsInput,
  ValidatePosPaymentsResult,
} from '@/features/sales/types/pos-order-rules.types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

const MODES_WITH_PAYMENT = ['PAID', 'RESERVED', 'PREORDER']

/**
 * Validate POS Payments
 *
 * - UNPAID / QUOTE: payments are ignored.
 * - PAID: payments must cover the total (no payments → one CASH payment for the total).
 * - RESERVED / PREORDER: partial payments allowed, but never above the total.
 * - Any excess must come from CASH rows: it is change. Cash rows are captured
 *   for what they cover (last row first) and keep { tendered, change } as metadata,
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
}: ValidatePosPaymentsInput): ValidatePosPaymentsResult {
  if (!MODES_WITH_PAYMENT.includes(checkoutMode)) return { payments: [], warnings: [] }

  const totalCents = toCents(total)

  if (checkoutMode === 'PAID' && payments.length === 0) {
    return { payments: [{ method: 'CASH', amount: total }], warnings: [] }
  }

  const warnings: OfflineSaleWarning[] = []
  const paidCents = payments.reduce((sum, p) => sum + toCents(p.amount), 0)

  if (checkoutMode === 'PAID' && paidCents < totalCents) {
    const missing = fromCents(totalCents - paidCents)
    if (!offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT, { missing })
    warnings.push({ code: 'PAYMENT_SHORT', missing })
  }

  const excessCents = paidCents - totalCents
  if (excessCents <= 0) return { payments: payments.map((p) => ({ ...p })), warnings }

  const cashCents = payments.reduce((sum, p) => (p.method === 'CASH' ? sum + toCents(p.amount) : sum), 0)
  if (cashCents < excessCents) {
    const nonCashExcess = fromCents(excessCents - cashCents)
    if (!offline) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_OVERPAID_NON_CASH, { excess: nonCashExcess })
    }
    warnings.push({ code: 'PAYMENT_OVER_NON_CASH', excess: nonCashExcess })
  }

  // Return the change from cash rows, last row first.
  let remainingChange = Math.min(excessCents, cashCents)
  const validated: Array<ValidatedPosPayment | null> = payments.map((p) => ({ ...p }))

  for (let i = validated.length - 1; i >= 0 && remainingChange > 0; i--) {
    const payment = validated[i]
    if (!payment || payment.method !== 'CASH') continue

    const tenderedCents = toCents(payment.amount)
    const changeCents = Math.min(tenderedCents, remainingChange)
    remainingChange -= changeCents

    validated[i] =
      tenderedCents === changeCents
        ? null
        : {
            ...payment,
            amount: fromCents(tenderedCents - changeCents),
            metadata: { tendered: fromCents(tenderedCents), change: fromCents(changeCents) },
          }
  }

  return { payments: validated.filter((p): p is ValidatedPosPayment => p !== null), warnings }
}

function toCents(amount: number): number {
  return Math.round(amount * 100 + 1e-6)
}

function fromCents(cents: number): number {
  return cents / 100
}
