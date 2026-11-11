import { Prisma } from '@prisma/client';

import { DEFAULT_MAIN_REGISTER_NAME } from '@/features/cash-registers/constants/cash-registers.constants';
import { createCashRegisterData } from '@/features/cash-registers/data/create-cash-register.data';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Ensure Main Cash Register Data
 *
 * Safety net (spec §4.2): creates the "Caja principal" of an active branch
 * that has no active register, for instance one created by the old code
 * between the migration and the deploy. Idempotent: a branch that already has
 * an active register, or an archived branch, is left alone.
 *
 * Lock order (spec §4.0, "ensureMainCashRegisterData"):
 *   store FOR KEY SHARE → branch FOR KEY SHARE (and still open) →
 *   pg_advisory_xact_lock('cash_registers:<branchId>') → count → insert
 * The advisory serializes it with creating, renaming and archiving registers
 * of the same branch, and with itself, so two calls never insert twice.
 *
 * Runs inside the caller's transaction when given one (it must take nothing
 * before these locks that the order puts to their right); otherwise opens its own.
 *
 * TODO(stage 3): use lockStoreForCashData and lockBranchCashRegistersAdvisoryData
 * from cash-locks.data.ts once it exists; the SQL here is the same.
 *
 * @returns true if it created the register.
 */
export async function ensureMainCashRegisterData(
  storeId: string,
  branchId: string,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  if (!tx) {
    return prisma.$transaction((ownTx) => ensureMainCashRegisterData(storeId, branchId, ownTx));
  }

  await tx.$queryRaw(Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR KEY SHARE`);

  const branchOpen = await lockOpenBranchForStockData(tx, branchId);
  if (!branchOpen) return false;

  // The branch must be of this store: the register is written with both ids.
  const branchOfStore = await tx.branch.findFirst({ where: { id: branchId, storeId }, select: { id: true } });
  if (!branchOfStore) return false;

  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`cash_registers:${branchId}`}))`);

  const activeRegisters = await tx.cashRegister.count({
    where: { branchId, deletedAt: null },
  });
  if (activeRegisters > 0) return false;

  await createCashRegisterData(tx, { storeId, branchId, name: DEFAULT_MAIN_REGISTER_NAME });
  return true;
}
