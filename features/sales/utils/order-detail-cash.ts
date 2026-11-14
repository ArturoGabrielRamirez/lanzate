import type { OrderDetailCashContext, PaymentShiftAccess } from '@/features/sales/types/order-detail.types';

import type { RefundCashSource } from '@prisma/client';

/**
 * Cash-registers rules as the order detail shows them (cash registers §6.2).
 * They only hide and explain: each one mirrors a check the server makes anyway
 * (the file named next to each), so the UI never lets through something the
 * server would allow differently.
 */

/** The cash line of each payment and the refund's money source show only with cash registers on (§6.2). */
export function showsCashRegisters(context: OrderDetailCashContext): boolean {
  return context.mode !== 'DISABLED';
}

/**
 * R6 (§4.9; `lock-shift-for-payment-change.service.ts`): a payment of an open
 * shift may be changed or voided by its cashier, the owner or a supervisor; a
 * payment of a closed shift only by the owner or a supervisor, with a reason.
 * A payment without a shift ("sin caja"), or whose shift isn't known, goes on
 * as before.
 */
export function getPaymentShiftAccess(cashShiftId: string | null | undefined, context: OrderDetailCashContext): PaymentShiftAccess {
  const shift = cashShiftId ? context.paymentShifts[cashShiftId] : undefined;
  if (!shift) return { allowed: true, closedShift: null };
  if (shift.status === 'OPEN') return { allowed: shift.isViewerShift || context.isSupervisor, closedShift: null };
  return { allowed: context.isSupervisor, closedShift: shift };
}

/**
 * "Registrar pago" in cash (P3 (b); `resolve-payment-cash-shift.service.ts`,
 * channel `COUNTER`): only in "Obligatorio" is an employee without an open
 * shift kept from taking cash. In "Opcional" it goes "sin caja"; the owner
 * always can.
 */
export function isCounterCashBlocked(context: OrderDetailCashContext): boolean {
  return context.mode === 'REQUIRED' && !context.isOwner && !context.openShift;
}

/**
 * "Efectivo de la caja" for a refund or the deposit (§4.10; channel `REFUND`):
 * without an open shift an employee is rejected in "Opcional" and in
 * "Obligatorio"; the owner refunds "sin caja".
 */
export function isCashDrawerSourceDisabled(context: OrderDetailCashContext): boolean {
  return !context.openShift && !context.isOwner;
}

/**
 * The money source the toggle starts on: the drawer only when the viewer has
 * an open shift and the money being given back was charged in cash; anything
 * else (a card, a transfer, no shift) starts "Fuera de la caja". The person
 * can change it before confirming.
 */
export function pickDefaultRefundCashSource(methods: readonly string[], context: OrderDetailCashContext): RefundCashSource {
  return context.openShift && methods.includes('CASH') ? 'CASH_DRAWER' : 'OUTSIDE_DRAWER';
}
