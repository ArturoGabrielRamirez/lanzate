import type { CashRegisterLockTargets } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Register Lock Targets Data
 *
 * A register's store and branch ids, read without a lock (spec §4.2, §4.17):
 * both columns are set once when the register is created and never updated,
 * so this is safe to read before any transaction opens. The rename, archive,
 * withdraw and contribute actions use it to run `requireStoreAccessForAction`
 * with the right store before their service locks the register itself.
 */
export async function getCashRegisterLockTargetsData(registerId: string): Promise<CashRegisterLockTargets | null> {
  return prisma.cashRegister.findUnique({
    where: { id: registerId },
    select: { storeId: true, branchId: true },
  });
}
