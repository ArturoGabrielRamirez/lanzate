import type { CashShiftAdjustmentRowInput } from '@/features/cash-registers/types/cash-registers.types';

import type { CashMovementType, OrderPaymentMethod } from '@prisma/client';

interface MethodRef {
  method: OrderPaymentMethod;
  customKey?: string | null;
  methodLabel?: string | null;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** A method key as the adjustment rows keep it: `customKey` and its label only for a custom "Otro". */
function methodRow(ref: MethodRef, amount: number): CashShiftAdjustmentRowInput {
  const customKey = ref.method === 'OTHER' ? (ref.customKey ?? null) : null;
  return {
    method: ref.method,
    customKey,
    methodLabel: customKey ? (ref.methodLabel ?? null) : null,
    amount: round2(amount),
  };
}

/**
 * Build Shift Adjustment Rows
 *
 * The rows of the later adjustments of a CLOSED shift (spec §4.9, §4.7), one
 * function per event. All pure; the caller writes them with
 * `createCashShiftAdjustmentsData` under one `groupId`. Amounts are signed:
 * + raises the shift's expected, − lowers it.
 */

/** A method change moves the same amount: −old method, +new method. */
export function buildPaymentMethodChangeRows(
  payment: MethodRef & { amount: number },
  newMethod: MethodRef,
): CashShiftAdjustmentRowInput[] {
  return [methodRow(payment, -payment.amount), methodRow(newMethod, payment.amount)];
}

/** A voided payment leaves the shift: −its method. */
export function buildPaymentVoidRows(payment: MethodRef & { amount: number }): CashShiftAdjustmentRowInput[] {
  return [methodRow(payment, -payment.amount)];
}

/**
 * A voided movement undoes its effect on the drawer's cash: voiding an expense
 * raises the expected (+), voiding an income lowers it (−). Always CASH.
 */
export function buildMovementVoidRows(movement: { type: CashMovementType; amount: number }): CashShiftAdjustmentRowInput[] {
  const signed = movement.type === 'EXPENSE' ? movement.amount : -movement.amount;
  return [methodRow({ method: 'CASH' }, signed)];
}

/**
 * A Mercado Pago refund or chargeback of a payment of a CLOSED shift (spec
 * §4.11): −what MP gave back, on the payment's own method (informational: MP
 * money is never counted in the drawer).
 */
export function buildMpReversalRows(payment: MethodRef, refundAmount: number): CashShiftAdjustmentRowInput[] {
  return [methodRow(payment, -refundAmount)];
}
