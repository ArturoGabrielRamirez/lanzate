import { CashMovementCategory, CashMovementType } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashRegisterData, lockCashShiftData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { createCashMovementData, getCashShiftExpectedRevealedAtData } from '@/features/cash-registers/data/cash-movement.data';
import { getOpenCashShiftIdOfRegisterData } from '@/features/cash-registers/data/get-open-cash-shift-id-of-register.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { listOpenableRegistersData } from '@/features/cash-registers/data/list-openable-registers.data';
import { recordRegisterCashBetweenShiftsData } from '@/features/cash-registers/data/record-register-cash-between-shifts.data';
import { createSupplierPaymentData } from '@/features/cash-registers/data/supplier-payment.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { AssignSupplierPaymentInput, AssignSupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import { buildSupplierContributionReason } from '@/features/cash-registers/utils/build-supplier-contribution-reason';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Assign Supplier Payment Service
 *
 * Spec §4.8 "Asignar". Lock order (§4.0): store KEY SHARE →
 * `getStoreCashSettingsData(tx)` (after the store; `DISABLED` rejects every
 * assignment, with or without a contribution, P3) → branch KEY SHARE
 * (`lockOpenBranchForStockData`) → register, with the mode chosen BEFORE
 * taking it: NO KEY UPDATE with `contributeNow`, SHARE without (never SHARE
 * first to go up later: two assignments at once would deadlock each other) →
 * `listOpenableRegistersData` → with a contribution on an `IN_USE` register:
 * the register's `OPEN` shift (plain read) → shift SHARE → inserts; on a FREE
 * one: `recordRegisterCashBetweenShiftsData` (the register's `lastClosedCash`
 * rises) → insert of the pending payment.
 */
export async function assignSupplierPaymentService(
  input: AssignSupplierPaymentInput,
  actor: { userId: string },
): Promise<AssignSupplierPaymentResult> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const settings = await getStoreCashSettingsData(tx, input.storeId);
    if (settings.mode === 'DISABLED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    const register = await lockCashRegisterData(tx, input.registerId, input.contributeNow ? 'NO KEY UPDATE' : 'SHARE');
    if (!register || register.deletedAt || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    const openable = await listOpenableRegistersData(input.storeId, input.branchId, tx);
    const chosen = openable.find((candidate) => candidate.id === input.registerId);
    if (!chosen || chosen.status === 'PLAN_BLOCKED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    if (input.contributeNow) {
      const reason = buildSupplierContributionReason(input.supplierName);

      if (chosen.status === 'IN_USE') {
        const shiftId = await getOpenCashShiftIdOfRegisterData(tx, input.registerId);
        if (!shiftId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);

        const shift = await lockCashShiftData(tx, shiftId, 'SHARE');
        if (!shift || shift.status !== 'OPEN' || shift.registerId !== input.registerId) {
          throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
        }

        const expectedRevealedAt = await getCashShiftExpectedRevealedAtData(tx, shiftId);

        await createCashMovementData(tx, {
          storeId: input.storeId,
          registerId: input.registerId,
          shiftId,
          type: CashMovementType.INCOME,
          category: CashMovementCategory.OWNER_CONTRIBUTION,
          amount: input.assignedAmount,
          reason,
          supplierName: null,
          createdByUserId: actor.userId,
          recordedAfterReveal: expectedRevealedAt != null,
        });
      } else {
        await recordRegisterCashBetweenShiftsData(tx, {
          storeId: input.storeId,
          registerId: input.registerId,
          type: CashMovementType.INCOME,
          category: CashMovementCategory.OWNER_CONTRIBUTION,
          amount: input.assignedAmount,
          reason,
          createdByUserId: actor.userId,
        });
      }
    }

    const payment = await createSupplierPaymentData(tx, {
      storeId: input.storeId,
      registerId: input.registerId,
      supplierName: input.supplierName,
      assignedAmount: input.assignedAmount,
      note: input.note,
      createdByUserId: actor.userId,
    });

    return { supplierPaymentId: payment.id };
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'SUPPLIER_PAYMENT_ASSIGNED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    registerId: input.registerId,
    supplierPaymentId: result.supplierPaymentId,
    supplierName: input.supplierName,
    assignedAmount: input.assignedAmount,
    contributed: input.contributeNow,
  });

  return result;
}
