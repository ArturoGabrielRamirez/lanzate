import type { BalanceRegisterOption } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * List Balance Registers Data
 *
 * Every register of the store for the balance's register filter, the archived
 * ones included (their shifts and movements are still in the balance), active
 * ones first, then by name.
 */
export async function listBalanceRegistersData(storeId: string): Promise<BalanceRegisterOption[]> {
  const registers = await prisma.cashRegister.findMany({
    where: { storeId },
    orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, name: true, branchId: true, deletedAt: true },
  });

  return registers
    .map((register) => ({
      id: register.id,
      name: register.name,
      branchId: register.branchId,
      archived: register.deletedAt !== null,
    }))
    .sort((a, b) => Number(a.archived) - Number(b.archived));
}
