import { SupplierPaymentStatus } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockStoreForCashData, lockSupplierPaymentData } from '@/features/cash-registers/data/cash-locks.data';
import { updateSupplierPaymentData } from '@/features/cash-registers/data/supplier-payment.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { UpdateSupplierPaymentInput, UpdateSupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Update Supplier Payment Service
 *
 * Spec §4.8 "Corregir". Lock order (§4.0): store KEY SHARE → payment NO KEY
 * UPDATE. Only a `PENDING` payment can be corrected; it never changes register
 * and never touches a contribution already recorded. It also works in "Sin
 * cajas" (with the flag on).
 */
export async function updateSupplierPaymentService(
  input: UpdateSupplierPaymentInput,
  actor: { userId: string },
): Promise<UpdateSupplierPaymentResult> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const payment = await lockSupplierPaymentData(tx, input.supplierPaymentId);
    if (!payment || payment.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    if (payment.status !== SupplierPaymentStatus.PENDING) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);

    await updateSupplierPaymentData(tx, input.supplierPaymentId, {
      supplierName: input.supplierName,
      assignedAmount: input.assignedAmount,
      note: input.note,
    });

    return { registerId: payment.registerId, before: { supplierName: payment.supplierName, assignedAmount: payment.assignedAmount } };
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'SUPPLIER_PAYMENT_UPDATED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    registerId: outcome.registerId,
    supplierPaymentId: input.supplierPaymentId,
    before: outcome.before,
    after: { supplierName: input.supplierName, assignedAmount: input.assignedAmount },
  });

  return { supplierPaymentId: input.supplierPaymentId };
}
