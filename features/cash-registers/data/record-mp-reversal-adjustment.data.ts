import { Prisma } from '@prisma/client';

import { lockCashShiftData } from '@/features/cash-registers/data/cash-locks.data';
import { withConflictClosedAtData } from '@/features/cash-registers/data/close-cash-shift.data';
import type { RecordMpReversalAdjustmentResult } from '@/features/cash-registers/types/cash-registers.types';
import { buildMpReversalRows } from '@/features/cash-registers/utils/build-shift-adjustment-rows';
import { isCashShiftStillOpen } from '@/features/cash-registers/utils/is-cash-shift-still-open';

const NOTHING_WRITTEN: RecordMpReversalAdjustmentResult = { wrote: false, shiftId: null };

/**
 * Record MP Reversal Adjustment Data (spec §4.11)
 *
 * THE one helper, idempotent, that every place where a Mercado Pago
 * `OrderRefund` becomes `SUCCEEDED` calls (webhook steps 1 and 2, the refund
 * made from Lanzate in its three branches, "already refunded" from the MP
 * panel), always under the order lock the caller already holds.
 *
 * - The refund's payment has no `cashShiftId` (a link payment, a checkout, a
 *   sale of a store without cash registers): returns without a single
 *   cash-registers query.
 * - The shift is `SHARE`-locked (spec §4.0 row "MP_REVERSAL adjustment": order
 *   → shift SHARE → adjustment [shift]); never `FOR UPDATE`, never the register.
 * - Shift still `OPEN`: writes nothing — closing it will count the refund (the
 *   summary already subtracts what MP gave back on its payments).
 * - Shift closed: `INSERT … ON CONFLICT (order_refund_id) DO NOTHING`, so
 *   however many paths record the same refund, in any order, there is one
 *   adjustment. If a close is running, the SHARE waits for it and then sees the
 *   shift closed (the close did not count the refund, it was not confirmed);
 *   if this call came first, the close waits and counts the already
 *   `SUCCEEDED` refund and nothing was written.
 *
 * Returns whether THIS call wrote the row, so the caller announces
 * `LATE_ADJUSTMENT` after the commit (and only once).
 */
export async function recordMpReversalAdjustmentData(
  tx: Prisma.TransactionClient,
  orderRefundId: string,
): Promise<RecordMpReversalAdjustmentResult> {
  const refund = await tx.orderRefund.findUnique({
    where: { id: orderRefundId },
    select: {
      id: true,
      orderId: true,
      orderPaymentId: true,
      amount: true,
      status: true,
      payment: { select: { id: true, cashShiftId: true, method: true, customKey: true } },
    },
  });
  // A refund that is not confirmed yet (PENDING) or never went out (FAILED) moved no money
  if (!refund || refund.status !== 'SUCCEEDED') return NOTHING_WRITTEN;

  const payment = refund.payment;
  if (!payment?.cashShiftId) return NOTHING_WRITTEN;

  const locked = await lockCashShiftData(tx, payment.cashShiftId, 'SHARE');
  const shift = locked ? await withConflictClosedAtData(tx, locked) : null;
  // Stage 19 (Horacio's decision 3): a `CONFLICT` shift already closed gets the
  // adjustment like a `CLOSED` one; an unclosed one, like an open one, nothing
  if (!shift || isCashShiftStillOpen(shift)) return NOTHING_WRITTEN;

  const [row] = buildMpReversalRows(
    { method: payment.method, customKey: payment.customKey },
    refund.amount.toNumber(),
  );

  const written = await tx.$executeRaw(Prisma.sql`
    INSERT INTO cash_shift_adjustments
      (id, shift_id, group_id, kind, method, custom_key, method_label, amount, order_id, order_payment_id, order_refund_id)
    VALUES
      (${crypto.randomUUID()}, ${shift.id}, ${crypto.randomUUID()}, 'MP_REVERSAL'::"CashShiftAdjustmentKind",
       ${row.method}::"OrderPaymentMethod", ${row.customKey}, ${row.methodLabel}, ${new Prisma.Decimal(row.amount)},
       ${refund.orderId}, ${payment.id}, ${refund.id})
    ON CONFLICT (order_refund_id) DO NOTHING
  `);

  return written > 0 ? { wrote: true, shiftId: shift.id } : NOTHING_WRITTEN;
}
