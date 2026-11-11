import { CashMovementType } from '@prisma/client';

import type { RecordRegisterCashBetweenShiftsInput, RegisterCashBetweenShiftsResult } from '@/features/cash-registers/types/cash-registers.types';

import type { Prisma } from '@prisma/client';

/**
 * Record Register Cash Between Shifts Data
 *
 * Spec §4.17: the insert of a shift-less `CashMovement` (`shiftId: null` —
 * the DB `CHECK` of spec §3.4 only allows this for `OWNER_WITHDRAWAL` and
 * `OWNER_CONTRIBUTION`) and the change to `CashRegister.lastClosedCash`, used
 * by "Retirar efectivo" and "Aportar efectivo" and, from stage 16 on, by
 * `assignSupplierPaymentAction` with `contributeNow` on a free register.
 *
 * Takes NO lock: the caller already holds what it needs before writing
 * (store KEY SHARE, the branch KEY SHARE only to contribute, the register NO
 * KEY UPDATE) — spec §4.0's order.
 */
export async function recordRegisterCashBetweenShiftsData(
  tx: Prisma.TransactionClient,
  input: RecordRegisterCashBetweenShiftsInput,
): Promise<RegisterCashBetweenShiftsResult> {
  const movement = await tx.cashMovement.create({
    data: {
      storeId: input.storeId,
      registerId: input.registerId,
      shiftId: null,
      type: input.type,
      category: input.category,
      amount: input.amount,
      reason: input.reason,
      createdByUserId: input.createdByUserId,
    },
    select: { id: true },
  });

  const delta = input.type === CashMovementType.INCOME ? input.amount : -input.amount;
  const register = await tx.cashRegister.update({
    where: { id: input.registerId },
    data: { lastClosedCash: { increment: delta } },
    select: { lastClosedCash: true },
  });

  return { movementId: movement.id, lastClosedCash: register.lastClosedCash.toNumber() };
}
