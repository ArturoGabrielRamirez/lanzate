import { CashMovementCategory, CashMovementType } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { listOpenableRegistersData } from '@/features/cash-registers/data/list-openable-registers.data';
import { recordRegisterCashBetweenShiftsData } from '@/features/cash-registers/data/record-register-cash-between-shifts.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { RegisterCashBetweenShiftsInput, RegisterCashBetweenShiftsResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Contribute Register Cash Service
 *
 * Spec §4.17 "Aportar efectivo". Lock order: store KEY SHARE →
 * `getStoreCashSettingsData(tx)` (after the store, never before — hallazgo 4
 * of review 2; `DISABLED` → `errors.cashRegisters.disabled`) → branch KEY
 * SHARE (`lockOpenBranchForStockData`; archived → `errors.branch.notFound`)
 * → register NO KEY UPDATE → re-validated against `listOpenableRegistersData`
 * the same way `openCashShiftService` does, so "free, not blocked by the
 * plan" is decided in exactly one place → insert the `INCOME /
 * OWNER_CONTRIBUTION` movement [store, branch, register] →
 * `lastClosedCash += amount`.
 *
 * Unlike withdrawing, this DOES lock the branch: a contribution RAISES the
 * register's cash, so without the branch lock an archive in progress could
 * read the register at $0, wait on the register, and archive it with the
 * just-contributed cash still inside.
 */
export async function contributeRegisterCashService(
  input: RegisterCashBetweenShiftsInput,
  actor: { userId: string },
): Promise<RegisterCashBetweenShiftsResult> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
  if (!input.branchId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const settings = await getStoreCashSettingsData(tx, input.storeId);
    if (settings.mode === 'DISABLED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId as string);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    // Re-read under the register's own lock, the same way openCashShiftService
    // validates a chosen register (spec §4.3): "free, not blocked by the plan"
    // is decided only here.
    const openable = await listOpenableRegistersData(input.storeId, input.branchId as string, tx);
    const chosen = openable.find((candidate) => candidate.id === input.registerId);
    if (!chosen || chosen.status === 'PLAN_BLOCKED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    if (chosen.status === 'IN_USE') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.CONTRIBUTION_REGISTER_IN_USE);

    return recordRegisterCashBetweenShiftsData(tx, {
      storeId: input.storeId,
      registerId: input.registerId,
      type: CashMovementType.INCOME,
      category: CashMovementCategory.OWNER_CONTRIBUTION,
      amount: input.amount,
      reason: input.reason,
      createdByUserId: actor.userId,
    });
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'REGISTER_CONTRIBUTION',
    storeId: input.storeId,
    actorUserId: actor.userId,
    registerId: input.registerId,
    movementId: result.movementId,
    amount: input.amount,
  });

  return result;
}
