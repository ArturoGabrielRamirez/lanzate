import type { ShiftExpected, ShiftMoneyLines } from '@/features/cash-registers/types/cash-registers.types';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Compute Shift Expected
 *
 * Pure arithmetic over `ShiftMoneyLines` (spec §4.0 "Esperado de efectivo"):
 *
 * ```
 * cash = openingCountedCash
 *      + Σ OrderPayment(CAPTURED, CASH, this shift).amount
 *      − Σ OrderRefund(SUCCEEDED, CASH_DRAWER, this shift).amount
 *      + Σ CashMovement(INCOME, not voided, this shift).amount
 *      − Σ CashMovement(EXPENSE, not voided, this shift, category ≠ CLOSING_WITHDRAWAL).amount
 * ```
 *
 * Every other method: `collected − refunded` (the refund is informational —
 * a Mercado Pago reversal, §4.11 — never something to count against a
 * `mpVerified` row, which is never declared either way).
 */
export function computeShiftExpected(lines: ShiftMoneyLines): ShiftExpected {
  const cash = round2(
    lines.openingCountedCash + lines.cashCollected - lines.cashRefundedFromDrawer + lines.movementsIncome - lines.movementsExpense,
  );

  const otherMethods = lines.otherMethodLines.map((line) => ({
    method: line.method,
    customKey: line.customKey,
    methodLabel: line.methodLabel,
    mpVerified: line.mpVerified,
    expected: round2(line.collected - line.refunded),
  }));

  return { cash, otherMethods };
}
