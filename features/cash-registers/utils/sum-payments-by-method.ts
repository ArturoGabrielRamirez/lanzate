import type { CashShiftAdjustmentRowInput } from '@/features/cash-registers/types/cash-registers.types';

interface PaymentLike {
  method: CashShiftAdjustmentRowInput['method'];
  customKey?: string | null;
  methodLabel?: string | null;
  amount: number;
}

/**
 * Sum Payments By Method
 *
 * Collapses a sale's payments into one adjustment row per method key (method
 * + `customKey`, like `CashShiftMethodTotal`), each with the summed `amount` —
 * what a closed shift's `LATE_OFFLINE_SALE` adjustment writes (spec §4.9).
 * `amount` is what was collected (cash: handed over minus the change), the
 * same figure the shift's expected uses (§4.0). Pure.
 */
export function sumPaymentsByMethod(payments: readonly PaymentLike[]): CashShiftAdjustmentRowInput[] {
  const rows = new Map<string, CashShiftAdjustmentRowInput>();

  for (const payment of payments) {
    const customKey = payment.method === 'OTHER' ? (payment.customKey ?? null) : null;
    const key = `${payment.method}:${customKey ?? ''}`;
    const existing = rows.get(key);
    if (existing) {
      existing.amount = Math.round((existing.amount + payment.amount) * 100) / 100;
      continue;
    }
    rows.set(key, {
      method: payment.method,
      customKey,
      methodLabel: customKey ? (payment.methodLabel ?? null) : null,
      amount: Math.round(payment.amount * 100) / 100,
    });
  }

  return [...rows.values()];
}
