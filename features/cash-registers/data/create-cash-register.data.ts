import type {
  CashRegisterRow,
  CreateCashRegisterDataInput,
} from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Create Cash Register Data
 *
 * Inserts one register. Takes NO lock: the caller already holds what the lock
 * order of spec §4.0 asks for before an insert. That is the store and the
 * branch, plus the branch's cash-registers advisory, for a branch other
 * sessions can see (ensureMainCashRegisterData, and creating a register from
 * the cash registers screen). For a branch created in the same transaction
 * (createStoreService, createBranchService), nobody else sees it yet, so
 * nothing else is needed.
 *
 * The name-per-branch partial unique index (cash_registers_name_per_branch_idx)
 * is only a backstop: callers check the name under the advisory and a P2002
 * here is an unexpected error (spec §3.4).
 */
export async function createCashRegisterData(
  tx: Prisma.TransactionClient,
  input: CreateCashRegisterDataInput,
): Promise<CashRegisterRow> {
  const register = await tx.cashRegister.create({
    data: { storeId: input.storeId, branchId: input.branchId, name: input.name },
    select: {
      id: true,
      storeId: true,
      branchId: true,
      name: true,
      lastClosedCash: true,
      deletedAt: true,
      createdAt: true,
    },
  });

  return { ...register, lastClosedCash: register.lastClosedCash.toNumber() };
}

/**
 * Whether an active register of this branch already has this name,
 * normalized (trim + case-insensitive) — spec §4.2, same pattern as
 * `branchNameExistsData`. Callers check this under
 * `lockBranchCashRegistersAdvisoryData`: the partial unique index
 * (`cash_registers_name_per_branch_idx`) is only a backstop (spec §3.4).
 *
 * @param excludeRegisterId - Pass the register being renamed so it doesn't collide with itself.
 */
export async function cashRegisterNameExistsData(
  branchId: string,
  name: string,
  excludeRegisterId?: string,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  const client = tx ?? prisma;

  const match = await client.cashRegister.findFirst({
    where: {
      branchId,
      deletedAt: null,
      ...(excludeRegisterId ? { id: { not: excludeRegisterId } } : {}),
      name: { equals: name.trim(), mode: 'insensitive' },
    },
    select: { id: true },
  });

  return match !== null;
}
