
import type {
  CashMovementLockTargets,
  CashShiftMovementRow,
  CreateCashMovementDataInput,
} from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Cash Movement Data
 *
 * Reads and writes for movements (spec §4.7) besides the locks of
 * `cash-locks.data.ts`.
 */

/**
 * A movement's store and shift ids, read without a lock — both immutable
 * once the movement is created, so this is safe before `voidCashMovementService`
 * opens its transaction (same idea as `getCashShiftLockTargetsData`).
 */
export async function getCashMovementLockTargetsData(movementId: string): Promise<CashMovementLockTargets | null> {
  return prisma.cashMovement.findUnique({ where: { id: movementId }, select: { storeId: true, shiftId: true } });
}

/**
 * Whether the shift's expected cash has already been shown to its cashier
 * (spec §4.7, blind close): read under the shift's own lock, held by the
 * caller — `lockCashShiftData(tx, shiftId, 'SHARE')` conflicts with
 * revealing's `NO KEY UPDATE`, so the two never race.
 */
export async function getCashShiftExpectedRevealedAtData(tx: Prisma.TransactionClient, shiftId: string): Promise<Date | null> {
  const shift = await tx.cashShift.findUnique({ where: { id: shiftId }, select: { expectedRevealedAt: true } });
  return shift?.expectedRevealedAt ?? null;
}

/**
 * Inserts the movement. Takes NO lock: the caller already holds the store
 * KEY SHARE and the shift SHARE that §4.0's order asks for before this
 * insert.
 */
export async function createCashMovementData(
  tx: Prisma.TransactionClient,
  input: CreateCashMovementDataInput,
): Promise<CashShiftMovementRow> {
  const movement = await tx.cashMovement.create({
    data: {
      storeId: input.storeId,
      registerId: input.registerId,
      shiftId: input.shiftId,
      type: input.type,
      category: input.category,
      amount: input.amount,
      reason: input.reason,
      supplierName: input.supplierName,
      createdByUserId: input.createdByUserId,
      recordedAfterReveal: input.recordedAfterReveal,
      supplierPaymentId: input.supplierPaymentId ?? null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
    select: { id: true, type: true, category: true, amount: true, reason: true, createdAt: true, createdByUserId: true, voidedAt: true },
  });

  return { ...movement, amount: movement.amount.toNumber() };
}

/**
 * A movement already recorded from the same offline operation (stage 19,
 * spec §4.16): same shift, cashier, device time, type, category and amount.
 * `cash_movements` has no reference column, and the schema does not change
 * in this stage, so this is what makes a retried upload idempotent. Read
 * under the shift's SHARE lock the caller holds; two uploads of the same
 * movement at once are kept apart by the queue's lock between tabs.
 */
export async function findOfflineCashMovementDuplicateData(
  tx: Prisma.TransactionClient,
  input: Pick<CreateCashMovementDataInput, 'shiftId' | 'createdByUserId' | 'type' | 'category' | 'amount'> & { createdAt: Date },
): Promise<CashShiftMovementRow | null> {
  const movement = await tx.cashMovement.findFirst({
    where: {
      shiftId: input.shiftId,
      createdByUserId: input.createdByUserId,
      createdAt: input.createdAt,
      type: input.type,
      category: input.category,
      amount: input.amount,
    },
    select: { id: true, type: true, category: true, amount: true, reason: true, createdAt: true, createdByUserId: true, voidedAt: true },
  });
  return movement ? { ...movement, amount: movement.amount.toNumber() } : null;
}

/**
 * Unlinks a voided movement from the supplier payment it paid (spec §4.8, P2),
 * so the payment can be paid again (`supplier_payment_id` is unique). Takes NO
 * lock of its own: the caller holds the movement `FOR NO KEY UPDATE`. It changes
 * a column with a unique index: Postgres takes `FOR UPDATE` on this
 * `cash_movements` row; no foreign key points at `cash_movements`, so it
 * collides with nobody (spec 4.0).
 */
export async function unlinkCashMovementSupplierPaymentData(tx: Prisma.TransactionClient, movementId: string): Promise<void> {
  await tx.cashMovement.update({ where: { id: movementId }, data: { supplierPaymentId: null }, select: { id: true } });
}

/** Marks the movement voided (spec §4.7 "Anular"). Takes NO lock: the caller already holds it `FOR NO KEY UPDATE`. */
export async function voidCashMovementData(
  tx: Prisma.TransactionClient,
  movementId: string,
  input: { voidedByUserId: string; voidReason: string },
): Promise<CashShiftMovementRow> {
  const movement = await tx.cashMovement.update({
    where: { id: movementId },
    data: { voidedAt: new Date(), voidedByUserId: input.voidedByUserId, voidReason: input.voidReason },
    select: { id: true, type: true, category: true, amount: true, reason: true, createdAt: true, createdByUserId: true, voidedAt: true },
  });

  return { ...movement, amount: movement.amount.toNumber() };
}
