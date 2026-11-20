import { CashMovementCategory, SupplierPaymentStatus } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import {
  lockCashMovementData,
  lockCashShiftData,
  lockStoreForCashData,
  lockSupplierPaymentData,
} from '@/features/cash-registers/data/cash-locks.data';
import { unlinkCashMovementSupplierPaymentData, voidCashMovementData } from '@/features/cash-registers/data/cash-movement.data';
import { withConflictClosedAtData } from '@/features/cash-registers/data/close-cash-shift.data';
import { createCashShiftAdjustmentsData } from '@/features/cash-registers/data/create-cash-shift-adjustments.data';
import { isCashRegisterArchivedData, reopenSupplierPaymentData } from '@/features/cash-registers/data/supplier-payment.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { CashShiftActor, CashShiftMovementRow, VoidCashMovementInput } from '@/features/cash-registers/types/cash-registers.types';
import { buildMovementVoidRows } from '@/features/cash-registers/utils/build-shift-adjustment-rows';
import { isCashShiftStillOpen } from '@/features/cash-registers/utils/is-cash-shift-still-open';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Void Cash Movement Service
 *
 * Spec §4.7 "Anular". Lock order: store KEY SHARE → shift SHARE → movement
 * NO KEY UPDATE → (the expense of a paid supplier payment) payment NO KEY
 * UPDATE → (plain read of the payment's register `deletedAt`: archived →
 * `SUPPLIER_PAYMENT_REGISTER_ARCHIVED`, rejected before anything is written,
 * P5) → void → (closed shift) adjustment [shift].
 *
 * - Stage 16 (P2): the expense of a paid supplier payment (`supplierPaymentId`)
 *   can be voided: the payment goes back to `PENDING` (paid amount and resolver
 *   cleared) and the voided movement is unlinked, in the same transaction.
 *
 * - OPEN shift: "el cajero del turno (o dueño o supervisor)"; the cashier
 *   also needs `canRecordMovements` (§7).
 * - CLOSED shift (stage 8a): only the owner or a supervisor. The movement is
 *   marked voided and a `MOVEMENT_VOIDED` adjustment in cash is written in the
 *   same transaction, with the opposite sign (voiding an expense raises the
 *   expected); after the commit `LATE_ADJUSTMENT` is announced. The reason is
 *   always required (the schema), so the adjustment always carries it.
 * - Stage 19: a `CONFLICT` shift ("choque sin conexión", P2 (a)) has its
 *   device's movements too. Unclosed, it is treated as OPEN; closed (it keeps
 *   its status, `closedAt` is set), as CLOSED. Its `closedAt` is read with a
 *   plain query under the shift's SHARE lock (`withConflictClosedAtData`),
 *   so the lock order does not change.
 * - `CLOSING_WITHDRAWAL` is never voidable, in either case (corrected with a
 *   count correction instead, §4.6).
 */
export async function voidCashMovementService(input: VoidCashMovementInput, actor: CashShiftActor): Promise<CashShiftMovementRow> {
  let shiftId = '';
  let adjustedShift = false;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    // `input.shiftId` comes from the action's unlocked read of the same movement
    // (`getCashMovementLockTargetsData`) and is immutable once the movement is
    // created, so it is safe to lock the shift before the movement itself.
    const locked = input.shiftId ? await lockCashShiftData(tx, input.shiftId, 'SHARE') : null;

    const movement = await lockCashMovementData(tx, input.movementId);
    if (!movement || movement.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_FOUND);
    if (movement.voidedAt) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED);
    if (movement.category === CashMovementCategory.CLOSING_WITHDRAWAL || !movement.shiftId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_VOIDABLE);
    }

    if (!locked) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    // Stage 19: an unclosed CONFLICT counts as OPEN, a closed one as CLOSED
    const shift = await withConflictClosedAtData(tx, locked);

    const closed = !isCashShiftStillOpen(shift);
    const isCashier = shift.openedByUserId === actor.userId;
    // A closed shift is the supervisor's: its own cashier no longer decides.
    // On an open shift the cashier also needs "Registrar movimientos" (§7),
    // the same permission `createCashMovementService` asks for.
    const allowed = closed
      ? actor.isSupervisor
      : actor.isOwner || actor.isSupervisor || (isCashier && actor.canRecordMovements);
    if (!allowed) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    shiftId = movement.shiftId;

    // Stage 16 (P2, P5): the expense of a paid supplier payment takes the payment
    // NO KEY UPDATE; if its register is archived nobody could pay or cancel the
    // reopened payment, so the voiding is rejected BEFORE anything is written
    const supplierPayment = movement.supplierPaymentId ? await lockSupplierPaymentData(tx, movement.supplierPaymentId) : null;
    if (supplierPayment && (await isCashRegisterArchivedData(tx, supplierPayment.registerId))) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_REGISTER_ARCHIVED);
    }

    const voided = await voidCashMovementData(tx, input.movementId, { voidedByUserId: actor.userId, voidReason: input.reason });

    if (supplierPayment) {
      // The payment goes back to PENDING and the voided movement is unlinked (the link is unique: a second payment would fail)
      if (supplierPayment.status === SupplierPaymentStatus.PAID) await reopenSupplierPaymentData(tx, supplierPayment.id);
      await unlinkCashMovementSupplierPaymentData(tx, input.movementId);
    }

    if (closed) {
      await createCashShiftAdjustmentsData(tx, {
        shiftId: movement.shiftId,
        groupId: crypto.randomUUID(),
        kind: 'MOVEMENT_VOIDED',
        rows: buildMovementVoidRows(voided),
        cashMovementId: input.movementId,
        actorUserId: actor.userId,
        reason: input.reason,
      });
      adjustedShift = true;
    }

    return voided;
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'MOVEMENT_VOIDED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId,
    movementId: input.movementId,
  });

  if (adjustedShift) {
    notifyCashEvent({
      kind: 'LATE_ADJUSTMENT',
      storeId: input.storeId,
      actorUserId: actor.userId,
      shiftId,
      adjustmentKind: 'MOVEMENT_VOIDED',
      orderId: null,
    });
  }

  return result;
}
