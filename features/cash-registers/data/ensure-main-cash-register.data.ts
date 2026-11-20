import { type Prisma } from '@prisma/client';

import { DEFAULT_MAIN_REGISTER_NAME } from '@/features/cash-registers/constants/cash-registers.constants';
import { lockBranchCashRegistersAdvisoryData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { createCashRegisterData } from '@/features/cash-registers/data/create-cash-register.data';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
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
 * Lock order (spec §4.0, "ensureMainCashRegisterData"), with the shared
 * helpers of `cash-locks.data.ts`:
 *   store FOR KEY SHARE → branch FOR KEY SHARE (and still open) →
 *   pg_advisory_xact_lock('cash_registers:<branchId>') → count → insert
 * The advisory serializes it with creating, renaming and archiving registers
 * of the same branch, and with itself, so two calls never insert twice.
 *
 * Runs inside the caller's transaction when given one (it must take nothing
 * before these locks that the order puts to their right); otherwise opens its
 * own, with the same `lock_timeout` and transaction options every cash
 * transaction uses (spec §4.0).
 *
 * Also rejects a closed store (hallazgo 4 of `reviews/stage-1-code-review-1.md`):
 * without this, an active branch of a closed store (closing a store does not
 * archive its branches, agent-os/specs/2026-11-10-cajas/spec.md §2.1 hallazgo 8
 * context) would get a register created under it by this safety net.
 *
 * @returns true if it created the register.
 */
export async function ensureMainCashRegisterData(
  storeId: string,
  branchId: string,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  if (!tx) {
    return prisma.$transaction(async (ownTx) => {
      await ownTx.$executeRaw`SET LOCAL lock_timeout = '10s'`;
      return ensureMainCashRegisterData(storeId, branchId, ownTx);
    }, STOCK_TRANSACTION_OPTIONS);
  }

  await lockStoreForCashData(tx, storeId);

  const store = await tx.store.findUnique({ where: { id: storeId }, select: { deletedAt: true } });
  if (!store || store.deletedAt) return false;

  const branchOpen = await lockOpenBranchForStockData(tx, branchId);
  if (!branchOpen) return false;

  // The branch must be of this store: the register is written with both ids.
  const branchOfStore = await tx.branch.findFirst({ where: { id: branchId, storeId }, select: { id: true } });
  if (!branchOfStore) return false;

  await lockBranchCashRegistersAdvisoryData(tx, branchId);

  const activeRegisters = await tx.cashRegister.count({
    where: { branchId, deletedAt: null },
  });
  if (activeRegisters > 0) return false;

  await createCashRegisterData(tx, { storeId, branchId, name: DEFAULT_MAIN_REGISTER_NAME });
  return true;
}
