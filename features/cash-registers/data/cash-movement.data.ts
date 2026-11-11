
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
    },
    select: { id: true, type: true, category: true, amount: true, reason: true, createdAt: true, createdByUserId: true, voidedAt: true },
  });

  return { ...movement, amount: movement.amount.toNumber() };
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
