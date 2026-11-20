import type { CashRegisterRow } from '@/features/cash-registers/types/cash-registers.types';

import type { Prisma } from '@prisma/client';

/**
 * Rename Cash Register Data
 *
 * Updates one register's name. Takes NO lock: the caller already holds what
 * spec §4.0's order asks for before writing a register (store KEY SHARE →
 * branch KEY SHARE → the branch's cash-registers advisory → register NO KEY
 * UPDATE), and already checked the new name against the active ones of this
 * branch (`cashRegisterNameExistsData`).
 */
export async function renameCashRegisterData(tx: Prisma.TransactionClient, registerId: string, name: string): Promise<CashRegisterRow> {
  const register = await tx.cashRegister.update({
    where: { id: registerId },
    data: { name },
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
