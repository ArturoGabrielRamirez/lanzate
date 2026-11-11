import { CashMovementCategory } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashMovementData, lockCashShiftData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { voidCashMovementData } from '@/features/cash-registers/data/cash-movement.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { CashShiftActor, CashShiftMovementRow, VoidCashMovementInput } from '@/features/cash-registers/types/cash-registers.types';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Void Cash Movement Service
 *
 * Spec §4.7 "Anular". Lock order: store KEY SHARE → shift SHARE → movement
 * NO KEY UPDATE.
 *
 * Stage 4 scope: only an OPEN shift — "el cajero del turno (o dueño o
 * supervisor)". Voiding a movement of a CLOSED shift (supervisor-only, with a
 * `MOVEMENT_VOIDED` adjustment and a `LATE_ADJUSTMENT` alert) is stage 8a.
 * `CLOSING_WITHDRAWAL` is never voidable, in either stage (corrected with a
 * count correction instead, §4.6).
 */
export async function voidCashMovementService(input: VoidCashMovementInput, actor: CashShiftActor): Promise<CashShiftMovementRow> {
  let shiftId = '';

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    // `input.shiftId` comes from the action's unlocked read of the same movement
    // (`getCashMovementLockTargetsData`) and is immutable once the movement is
    // created, so it is safe to lock the shift before the movement itself.
    const shift = input.shiftId ? await lockCashShiftData(tx, input.shiftId, 'SHARE') : null;

    const movement = await lockCashMovementData(tx, input.movementId);
    if (!movement || movement.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_FOUND);
    if (movement.voidedAt) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED);
    if (movement.category === CashMovementCategory.CLOSING_WITHDRAWAL || !movement.shiftId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_VOIDABLE);
    }

    if (!shift) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    if (shift.status !== 'OPEN') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);

    const isCashier = shift.openedByUserId === actor.userId;
    if (!isCashier && !actor.isOwner && !actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    shiftId = movement.shiftId;

    return voidCashMovementData(tx, input.movementId, { voidedByUserId: actor.userId, voidReason: input.reason });
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'MOVEMENT_VOIDED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId,
    movementId: input.movementId,
  });

  return result;
}
