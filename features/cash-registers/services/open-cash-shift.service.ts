import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockActiveCashOperatorData, lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { listOpenableRegistersData } from '@/features/cash-registers/data/list-openable-registers.data';
import { createCashShiftData, getLastClosedShiftData } from '@/features/cash-registers/data/open-cash-shift.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { OpenCashShiftActor, OpenCashShiftInput, OpenCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Open Cash Shift Service
 *
 * Spec §4.3. Lock order (§4.0, "Abrir"):
 *   store KEY SHARE → (getStoreCashSettingsData, after the store, never
 *   before — hallazgo 4 of review 2) → employee SHARE (not the owner) →
 *   branch KEY SHARE → register NO KEY UPDATE → insert [store, branch, register]
 *
 * - Re-checks `can_operate_cash_register` for a non-owner INSIDE the
 *   transaction (hallazgo 6): closes the race against a removal or against
 *   losing the permission in between the action's own check and here.
 * - "Register in use" is read explicitly, under the register's own lock, right
 *   after taking it (so a second opener of the SAME register sees the first
 *   one's shift once it commits). Two openings of the SAME PERSON on
 *   DIFFERENT registers aren't serialized by anything here — that race is
 *   caught by the `cash_shifts_one_open_per_user_idx` unique index, and
 *   `actionWrapper` translates its `P2002` to `CASH_SHIFT_ALREADY_OPEN`
 *   (spec §3.4).
 */
export async function openCashShiftService(input: OpenCashShiftInput, actor: OpenCashShiftActor): Promise<OpenCashShiftResult> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const settings = await getStoreCashSettingsData(tx, input.storeId);
    if (settings.mode === 'DISABLED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);

    if (!actor.isOwner) {
      const operator = await lockActiveCashOperatorData(tx, input.storeId, actor.userId);
      if (!operator || !operator.canOperate) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.deletedAt || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    // Re-read under the register's own lock: a second opener of this same
    // register waited here and now sees the first one's shift (spec §4.3).
    const openable = await listOpenableRegistersData(input.storeId, input.branchId, tx);
    const chosen = openable.find((candidate) => candidate.id === input.registerId);
    if (!chosen || chosen.status === 'PLAN_BLOCKED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    if (chosen.status === 'IN_USE') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_IN_USE);

    const openingExpectedCash = register.lastClosedCash;
    const openingDifference = round2(input.countedCash - openingExpectedCash);
    if (openingDifference !== 0 && !input.differenceReason?.trim()) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.OPENING_REASON_REQUIRED);
    }

    const previousShift = await getLastClosedShiftData(tx, input.registerId);

    const shift = await createCashShiftData(tx, {
      storeId: input.storeId,
      branchId: input.branchId,
      registerId: input.registerId,
      openedByUserId: actor.userId,
      openingExpectedCash,
      openingCountedCash: input.countedCash,
      openingDifferenceReason: openingDifference !== 0 ? input.differenceReason!.trim() : null,
      previousShiftId: previousShift?.id ?? null,
      clientReferenceId: input.clientReferenceId ?? null,
    });

    return {
      shiftId: shift.id,
      registerId: input.registerId,
      registerName: register.name,
      branchId: input.branchId,
      openedAt: shift.openedAt,
      openingExpectedCash,
      openingCountedCash: input.countedCash,
      openingDifference,
    };
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit (same convention as addOrderPaymentService's fireLog).
  notifyCashEvent({
    kind: 'SHIFT_OPENED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId: result.shiftId,
    openingDifference: result.openingDifference,
  });

  return result;
}
