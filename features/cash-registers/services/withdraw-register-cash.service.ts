import { CashMovementCategory, CashMovementType } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { cashRegisterHasOpenShiftData } from '@/features/cash-registers/data/archive-cash-register.data';
import { lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { recordRegisterCashBetweenShiftsData } from '@/features/cash-registers/data/record-register-cash-between-shifts.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { RegisterCashBetweenShiftsInput, RegisterCashBetweenShiftsResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Withdraw Register Cash Service
 *
 * Spec §4.17 "Retirar efectivo". Lock order: store KEY SHARE → register NO
 * KEY UPDATE → re-reads `deletedAt` and the register's open shift (plain
 * read: every opening already waits on the register) → insert the `EXPENSE /
 * OWNER_WITHDRAWAL` movement [store, register] → `lastClosedCash -= amount`.
 *
 * Does NOT lock the branch (hallazgo 6 of review 2): this only ever LOWERS a
 * register's cash, so it never races archiving a branch into reserving money
 * that isn't there yet — see `recordRegisterCashBetweenShiftsData`'s and this
 * file's own comments for the full argument.
 */
export async function withdrawRegisterCashService(
  input: RegisterCashBetweenShiftsInput,
  actor: { userId: string },
): Promise<RegisterCashBetweenShiftsResult> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.deletedAt || register.storeId !== input.storeId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    if (await cashRegisterHasOpenShiftData(tx, input.registerId)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_REGISTER_IN_USE);
    }

    if (input.amount > register.lastClosedCash) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_AVAILABLE_CASH);
    }

    return recordRegisterCashBetweenShiftsData(tx, {
      storeId: input.storeId,
      registerId: input.registerId,
      type: CashMovementType.EXPENSE,
      category: CashMovementCategory.OWNER_WITHDRAWAL,
      amount: input.amount,
      reason: input.reason,
      createdByUserId: actor.userId,
    });
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit (spec §4.13; stage 15 alerts the owner
  // when `amount ≥ largeExpenseThreshold`, same as a regular movement).
  notifyCashEvent({
    kind: 'REGISTER_WITHDRAWAL',
    storeId: input.storeId,
    actorUserId: actor.userId,
    registerId: input.registerId,
    movementId: result.movementId,
    amount: input.amount,
  });

  return result;
}
