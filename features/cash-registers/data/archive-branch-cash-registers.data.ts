import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Marks `deletedAt` on every active register of a branch that is being
 * archived (spec §4.12, "Archivar sucursal") — a register follows its branch.
 *
 * Takes no lock of its own beyond the `NO KEY UPDATE` of the `UPDATE` itself
 * (never `FOR UPDATE` on `cash_registers`, §4.0). The caller already holds the
 * store `KEY SHARE` and the branch `FOR UPDATE`, and already checked the
 * branch has no open shift, no cash left and no pending supplier payment
 * (`getBranchCashBlockersData`). It is the only path that writes several
 * registers in one transaction, and no path holds a register and then asks
 * for a branch (§4.0, point 5).
 *
 * @returns how many registers were archived.
 */
export async function archiveBranchCashRegistersData(tx: PrismaTransactionClient, branchId: string): Promise<number> {
  const { count } = await tx.cashRegister.updateMany({
    where: { branchId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return count;
}
