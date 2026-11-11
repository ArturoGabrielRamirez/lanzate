import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { createCashMovementData, getCashShiftExpectedRevealedAtData } from '@/features/cash-registers/data/cash-movement.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { CashShiftActor, CashShiftMovementRow, CreateCashMovementInput } from '@/features/cash-registers/types/cash-registers.types';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Create Cash Movement Service
 *
 * Spec §4.7 "Registrar". Lock order: store KEY SHARE → shift SHARE → insert
 * [store, register, shift]. `recordedAfterReveal` is read under the shift's
 * own SHARE lock — it conflicts with revealing's NO KEY UPDATE, so the two
 * never race.
 *
 * Permission: `can_record_cash_movements` (already checked by the action's
 * `requireStoreAccessForAction`, and re-checked here against the actor
 * context — hallazgo-6-style defense against a permission lost in between)
 * AND being the shift's own cashier, or the owner, or a supervisor.
 */
export async function createCashMovementService(input: CreateCashMovementInput, actor: CashShiftActor): Promise<CashShiftMovementRow> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const shift = await lockCashShiftData(tx, input.shiftId, 'SHARE');
    if (!shift || shift.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    if (shift.status !== 'OPEN') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);

    const isCashier = shift.openedByUserId === actor.userId;
    if (!actor.canRecordMovements || (!isCashier && !actor.isOwner && !actor.isSupervisor)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    const expectedRevealedAt = await getCashShiftExpectedRevealedAtData(tx, input.shiftId);
    const recordedAfterReveal = expectedRevealedAt != null;

    return createCashMovementData(tx, {
      storeId: input.storeId,
      registerId: shift.registerId,
      shiftId: input.shiftId,
      type: input.type,
      category: input.category,
      amount: input.amount,
      reason: input.reason,
      supplierName: input.supplierName ?? null,
      createdByUserId: actor.userId,
      recordedAfterReveal,
    });
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'MOVEMENT_CREATED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId: input.shiftId,
    movementId: result.id,
    type: input.type,
    category: input.category,
    amount: input.amount,
  });

  return result;
}
