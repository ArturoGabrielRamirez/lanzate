import { SupplierPaymentStatus } from '@prisma/client';

import type { CreateSupplierPaymentDataInput, SupplierPaymentLockTargets } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Supplier Payment Data
 *
 * Reads and writes of pending supplier payments (spec §4.8) besides the lock of
 * `cash-locks.data.ts` (`lockSupplierPaymentData`). Every write here takes NO
 * lock: the caller already holds what spec §4.0's order asks for.
 */

/**
 * A payment's store, register and branch ids, read without a lock — all
 * immutable once created, so it is safe before the service opens its
 * transaction (same idea as `getCashRegisterLockTargetsData`). The actions
 * use it to check the permission against the right store.
 */
export async function getSupplierPaymentLockTargetsData(supplierPaymentId: string): Promise<SupplierPaymentLockTargets | null> {
  const payment = await prisma.cashSupplierPayment.findUnique({
    where: { id: supplierPaymentId },
    select: { storeId: true, registerId: true, register: { select: { branchId: true } } },
  });
  if (!payment) return null;
  return { storeId: payment.storeId, registerId: payment.registerId, branchId: payment.register.branchId };
}

/** Inserts a `PENDING` payment. */
export async function createSupplierPaymentData(tx: Prisma.TransactionClient, input: CreateSupplierPaymentDataInput): Promise<{ id: string }> {
  return tx.cashSupplierPayment.create({
    data: {
      storeId: input.storeId,
      registerId: input.registerId,
      supplierName: input.supplierName,
      assignedAmount: input.assignedAmount,
      note: input.note,
      createdByUserId: input.createdByUserId,
    },
    select: { id: true },
  });
}

/** Corrects the supplier, the assigned amount and the note of a `PENDING` payment. */
export async function updateSupplierPaymentData(
  tx: Prisma.TransactionClient,
  id: string,
  input: { supplierName: string; assignedAmount: number; note: string | null },
): Promise<void> {
  await tx.cashSupplierPayment.update({
    where: { id },
    data: { supplierName: input.supplierName, assignedAmount: input.assignedAmount, note: input.note },
    select: { id: true },
  });
}

/** `PAID`, with what was really paid and who marked it. */
export async function markSupplierPaymentPaidData(
  tx: Prisma.TransactionClient,
  id: string,
  input: { paidAmount: number; resolvedByUserId: string },
): Promise<void> {
  await tx.cashSupplierPayment.update({
    where: { id },
    data: {
      status: SupplierPaymentStatus.PAID,
      paidAmount: input.paidAmount,
      resolvedAt: new Date(),
      resolvedByUserId: input.resolvedByUserId,
    },
    select: { id: true },
  });
}

/** `CANCELLED`, with the reason and who cancelled it. */
export async function cancelSupplierPaymentData(
  tx: Prisma.TransactionClient,
  id: string,
  input: { cancelReason: string; resolvedByUserId: string },
): Promise<void> {
  await tx.cashSupplierPayment.update({
    where: { id },
    data: {
      status: SupplierPaymentStatus.CANCELLED,
      cancelReason: input.cancelReason,
      resolvedAt: new Date(),
      resolvedByUserId: input.resolvedByUserId,
    },
    select: { id: true },
  });
}

/** Back to `PENDING` (voiding the expense that paid it, spec §4.8, P2): the paid amount and who resolved it are cleared. */
export async function reopenSupplierPaymentData(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.cashSupplierPayment.update({
    where: { id },
    data: { status: SupplierPaymentStatus.PENDING, paidAmount: null, resolvedAt: null, resolvedByUserId: null },
    select: { id: true },
  });
}

/** Whether the register is archived (`deletedAt` set). A plain read, no lock (spec §4.8, P5). */
export async function isCashRegisterArchivedData(tx: Prisma.TransactionClient, registerId: string): Promise<boolean> {
  const register = await tx.cashRegister.findUnique({ where: { id: registerId }, select: { deletedAt: true } });
  return register?.deletedAt != null;
}
