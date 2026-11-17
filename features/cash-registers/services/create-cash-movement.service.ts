import { LATE_OFFLINE_MOVEMENT_ALERT_KIND } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import {
  createCashMovementData,
  findOfflineCashMovementDuplicateData,
  getCashShiftExpectedRevealedAtData,
} from '@/features/cash-registers/data/cash-movement.data';
import { getCashShiftCloseInfoData, withConflictClosedAtData } from '@/features/cash-registers/data/close-cash-shift.data';
import { createCashShiftAdjustmentsData } from '@/features/cash-registers/data/create-cash-shift-adjustments.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type {
  CashShiftActor,
  CashShiftMovementRow,
  CreateCashMovementInput,
  CreateOfflineCashMovementInput,
  OfflineCashShiftOperationResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { buildLateOfflineMovementRows } from '@/features/cash-registers/utils/build-shift-adjustment-rows';
import { isCashShiftStillOpen } from '@/features/cash-registers/utils/is-cash-shift-still-open';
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

/**
 * Create Offline Cash Movement Service
 *
 * Spec §4.16 (stage 19): a movement the POS recorded without connection,
 * uploaded from the queue before the shift's close. Same lock order as the
 * online one (§4.0, "Movimiento"): store KEY SHARE → shift SHARE → insert.
 *
 * Differences with the online movement:
 * - The shift may be a `CONFLICT` one not closed yet: its movements go to it
 *   (P2 (a)).
 * - A shift already closed (`CLOSED`, or a closed `CONFLICT`) takes the
 *   movement as a late one when it was made before the close (`createdAt <
 *   closedAt`, like a late offline sale, §4.9): the movement goes to that
 *   shift and a later adjustment in cash (`LATE_OFFLINE_SALE` with
 *   `cashMovementId`: the schema has no kind of its own for it, and this
 *   stage adds no migration) moves its expected, since the cash was already
 *   in, or out of, the drawer when it was counted. Made after the close, it
 *   still rejects with `CASH_SHIFT_NOT_OPEN` (to review).
 * - Idempotent: a movement already recorded from this same operation
 *   (`findOfflineCashMovementDuplicateData`) is not recorded twice. Looked up
 *   before deciding whether it is late (review 2, minor 5).
 * - A late movement is recorded with `recordedAfterReveal: false`: its own
 *   adjustment already explains it.
 * - Clock risk (spec §4.16): `createdAt` is the device time and an online
 *   close's `closedAt` is the server's. A device clock running ahead can put
 *   a movement made before a supervisor's close "after" it, and it goes to
 *   review (`CASH_SHIFT_NOT_OPEN`).
 * - `createdAt` is the device time as the device sent it (not clamped to
 *   now, unlike the offline opening and close: a clamped value would change
 *   on every retry and break the idempotency check).
 */
export async function createOfflineCashMovementService(
  input: CreateOfflineCashMovementInput,
  actor: CashShiftActor,
): Promise<OfflineCashShiftOperationResult> {
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const locked = await lockCashShiftData(tx, input.shiftId, 'SHARE');
    if (!locked || locked.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    const shift = await withConflictClosedAtData(tx, locked);

    const isCashier = shift.openedByUserId === actor.userId;
    if (!actor.canRecordMovements || (!isCashier && !actor.isOwner && !actor.isSupervisor)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    // The device time as it came, never clamped: it is part of what makes a retry idempotent
    const createdAt = input.createdAt;
    const conflict = shift.status === 'CONFLICT';

    // Review 2, minor 5: the duplicate is looked up before deciding whether
    // the movement is late, so one already recorded (its answer lost) whose
    // shift closed meanwhile is answered as done instead of going to review
    const duplicate = await findOfflineCashMovementDuplicateData(tx, {
      shiftId: input.shiftId,
      createdByUserId: actor.userId,
      createdAt,
      type: input.type,
      category: input.category,
      amount: input.amount,
    });
    if (duplicate) return { result: { applied: true, shiftId: shift.id, conflict }, created: null, late: false };

    // Made before a close that got there first: a late movement of that shift
    let late = false;
    if (!isCashShiftStillOpen(shift)) {
      const info = await getCashShiftCloseInfoData(tx, input.shiftId);
      if (!info?.closedAt || createdAt.getTime() >= info.closedAt.getTime()) {
        throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
      }
      late = true;
    }

    // A late movement is explained by its own adjustment: it is not one
    // "registrado al cierre" (review 2, minor 5)
    const expectedRevealedAt = late ? null : await getCashShiftExpectedRevealedAtData(tx, input.shiftId);

    const movement = await createCashMovementData(tx, {
      storeId: input.storeId,
      registerId: shift.registerId,
      shiftId: input.shiftId,
      type: input.type,
      category: input.category,
      amount: input.amount,
      reason: input.reason,
      supplierName: input.supplierName ?? null,
      createdByUserId: actor.userId,
      recordedAfterReveal: expectedRevealedAt != null,
      createdAt,
    });

    if (late) {
      await createCashShiftAdjustmentsData(tx, {
        shiftId: input.shiftId,
        groupId: crypto.randomUUID(),
        kind: 'LATE_OFFLINE_SALE',
        rows: buildLateOfflineMovementRows(movement),
        cashMovementId: movement.id,
        actorUserId: actor.userId,
        reason: input.reason,
      });
    }

    return { result: { applied: true, shiftId: shift.id, conflict }, created: movement, late };
  }, STOCK_TRANSACTION_OPTIONS);

  if (outcome.created) {
    notifyCashEvent({
      kind: 'MOVEMENT_CREATED',
      storeId: input.storeId,
      actorUserId: actor.userId,
      shiftId: input.shiftId,
      movementId: outcome.created.id,
      type: input.type,
      category: input.category,
      amount: input.amount,
    });
  }

  if (outcome.created && outcome.late) {
    notifyCashEvent({
      kind: 'LATE_ADJUSTMENT',
      storeId: input.storeId,
      actorUserId: actor.userId,
      shiftId: input.shiftId,
      // The adjustment is a `LATE_OFFLINE_SALE` row; the alert says it was a movement (review 2, minor 6)
      adjustmentKind: LATE_OFFLINE_MOVEMENT_ALERT_KIND,
      orderId: null,
    });
  }

  return outcome.result;
}
