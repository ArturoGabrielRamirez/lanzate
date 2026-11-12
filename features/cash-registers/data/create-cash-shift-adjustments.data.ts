import { Prisma } from '@prisma/client';

import type { CreateCashShiftAdjustmentsInput } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Create Cash Shift Adjustments Data
 *
 * Writes the rows of ONE adjustment event of a closed shift (spec §3.2,
 * `CashShiftAdjustment`, requirements §7): one row per method touched, all
 * sharing `groupId` (a method change writes −old and +new). The amount is
 * signed: + raises the shift's expected, − lowers it.
 *
 * Takes NO lock: the caller already holds the shift `FOR SHARE` (spec §4.0,
 * "[shift]" in the path's row), which is what an insert pointing at the shift
 * needs. Prisma only in this `.data.ts`, like `open-cash-shift.data.ts`.
 */
export async function createCashShiftAdjustmentsData(tx: Prisma.TransactionClient, input: CreateCashShiftAdjustmentsInput): Promise<void> {
  if (input.rows.length === 0) return;

  await tx.cashShiftAdjustment.createMany({
    data: input.rows.map((row) => ({
      shiftId: input.shiftId,
      groupId: input.groupId,
      kind: input.kind,
      method: row.method,
      customKey: row.customKey,
      methodLabel: row.methodLabel,
      amount: new Prisma.Decimal(row.amount),
      orderId: input.orderId ?? null,
      orderPaymentId: input.orderPaymentId ?? null,
      cashMovementId: input.cashMovementId ?? null,
      actorUserId: input.actorUserId ?? null,
      reason: input.reason ?? null,
    })),
  });
}
