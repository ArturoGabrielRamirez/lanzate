import { CashMovementCategory, CashMovementType, SupplierPaymentStatus } from '@prisma/client';

import { SUPPLIER_PAYMENT_PAID_REASON } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftData, lockStoreForCashData, lockSupplierPaymentData } from '@/features/cash-registers/data/cash-locks.data';
import { createCashMovementData, getCashShiftExpectedRevealedAtData } from '@/features/cash-registers/data/cash-movement.data';
import { getOpenCashShiftIdOfRegisterData } from '@/features/cash-registers/data/get-open-cash-shift-id-of-register.data';
import { markSupplierPaymentPaidData } from '@/features/cash-registers/data/supplier-payment.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type {
  CashShiftActor,
  PaySupplierPaymentInput,
  PaySupplierPaymentResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Pay Supplier Payment Service
 *
 * Spec §4.8 "Marcar pagado" (P1). Lock order (§4.0): store KEY SHARE → the
 * register's open shift (plain read, `status = 'OPEN'` only: an unclosed
 * `CONFLICT` shift does not occupy the register) → shift SHARE, re-validated
 * strict (`status === 'OPEN'`, not `isCashShiftStillOpen`, and the shift's
 * register is the payment's) → payment NO KEY UPDATE (two at once: the second
 * sees it `PAID`) → insert of the `EXPENSE / SUPPLIER_PAYMENT` movement
 * [store, register, shift, payment] → update of the payment.
 *
 * Permission, re-checked inside like `createCashMovementService`: the shift's
 * own cashier, the owner or a supervisor, and `can_record_cash_movements`.
 * Paying never raises `LARGE_EXPENSE` (P4): it only alerts when the paid amount
 * differs from the assigned one.
 */
export async function paySupplierPaymentService(input: PaySupplierPaymentInput, actor: CashShiftActor): Promise<PaySupplierPaymentResult> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const shiftId = await getOpenCashShiftIdOfRegisterData(tx, input.registerId);
    if (!shiftId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED);

    const shift = await lockCashShiftData(tx, shiftId, 'SHARE');
    if (!shift || shift.storeId !== input.storeId || shift.status !== 'OPEN' || shift.registerId !== input.registerId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    }

    const isCashier = shift.openedByUserId === actor.userId;
    if (!actor.canRecordMovements || (!isCashier && !actor.isOwner && !actor.isSupervisor)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    const payment = await lockSupplierPaymentData(tx, input.supplierPaymentId);
    // The payment must belong to the register of the shift it is paid from (the action derives it from the row, this keeps a future caller honest)
    if (!payment || payment.storeId !== input.storeId || payment.registerId !== input.registerId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    }
    if (payment.status !== SupplierPaymentStatus.PENDING) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);

    const expectedRevealedAt = await getCashShiftExpectedRevealedAtData(tx, shiftId);

    const movement = await createCashMovementData(tx, {
      storeId: input.storeId,
      registerId: input.registerId,
      shiftId,
      type: CashMovementType.EXPENSE,
      category: CashMovementCategory.SUPPLIER_PAYMENT,
      amount: input.paidAmount,
      reason: input.reason?.trim() || SUPPLIER_PAYMENT_PAID_REASON,
      supplierName: payment.supplierName,
      supplierPaymentId: payment.id,
      createdByUserId: actor.userId,
      recordedAfterReveal: expectedRevealedAt != null,
    });

    await markSupplierPaymentPaidData(tx, payment.id, { paidAmount: input.paidAmount, resolvedByUserId: actor.userId });

    return { movementId: movement.id, shiftId, supplierName: payment.supplierName, assignedAmount: payment.assignedAmount };
  }, STOCK_TRANSACTION_OPTIONS);

  // Not MOVEMENT_CREATED: paying a pending payment never raises LARGE_EXPENSE (P4)
  notifyCashEvent({
    kind: 'SUPPLIER_PAYMENT_PAID',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId: outcome.shiftId,
    registerId: input.registerId,
    supplierPaymentId: input.supplierPaymentId,
    movementId: outcome.movementId,
    supplierName: outcome.supplierName,
    assignedAmount: outcome.assignedAmount,
    paidAmount: input.paidAmount,
  });

  return { supplierPaymentId: input.supplierPaymentId, movementId: outcome.movementId, shiftId: outcome.shiftId };
}
