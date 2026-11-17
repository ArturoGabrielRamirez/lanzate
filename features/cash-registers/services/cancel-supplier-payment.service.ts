import { SupplierPaymentStatus } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockStoreForCashData, lockSupplierPaymentData } from '@/features/cash-registers/data/cash-locks.data';
import { cancelSupplierPaymentData } from '@/features/cash-registers/data/supplier-payment.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { CancelSupplierPaymentInput, CancelSupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Cancel Supplier Payment Service
 *
 * Spec §4.8 "Cancelar". Lock order (§4.0): store KEY SHARE → payment NO KEY
 * UPDATE. Only a `PENDING` payment can be cancelled, with a required reason. It
 * also works in "Sin cajas" (with the flag on). If the owner takes the money
 * away, that is a separate "Retiro del dueño" / "Retirar efectivo".
 */
export async function cancelSupplierPaymentService(
  input: CancelSupplierPaymentInput,
  actor: { userId: string },
): Promise<CancelSupplierPaymentResult> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const payment = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const locked = await lockSupplierPaymentData(tx, input.supplierPaymentId);
    if (!locked || locked.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    if (locked.status !== SupplierPaymentStatus.PENDING) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);

    await cancelSupplierPaymentData(tx, input.supplierPaymentId, { cancelReason: input.reason, resolvedByUserId: actor.userId });

    return locked;
  }, STOCK_TRANSACTION_OPTIONS);

  notifyCashEvent({
    kind: 'SUPPLIER_PAYMENT_CANCELLED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    registerId: payment.registerId,
    supplierPaymentId: input.supplierPaymentId,
    supplierName: payment.supplierName,
    assignedAmount: payment.assignedAmount,
    reason: input.reason,
  });

  return { supplierPaymentId: input.supplierPaymentId };
}
