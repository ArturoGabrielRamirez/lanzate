import type { BalanceDataQuery, BalanceMovementRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Balance Movements Data
 *
 * The store's movements of the period that were not voided (spec §4.14
 * "movimientos por categoría"), the between-shifts ones included ("Retirar
 * efectivo" / "Aportar efectivo", no shift, §4.17), each with its register and
 * the cashier of its shift.
 *
 * Only the branch filter applies here (the register's branch): the result
 * needs every drawer expense of the branch, and the register and cashier
 * filters of the cash flow are applied by `summarizeBalanceFlow`. A voided
 * movement moved no money, so it is left out (a voided one of a closed shift
 * is already an adjustment of that shift).
 *
 * Read-only, no lock.
 */
export async function getBalanceMovementsData(query: BalanceDataQuery): Promise<BalanceMovementRow[]> {
  const movements = await prisma.cashMovement.findMany({
    where: {
      storeId: query.storeId,
      voidedAt: null,
      createdAt: { gte: query.from, lte: query.to },
      ...(query.branchId ? { register: { branchId: query.branchId } } : {}),
    },
    select: {
      type: true,
      category: true,
      amount: true,
      registerId: true,
      shiftId: true,
      shift: { select: { openedByUserId: true } },
    },
  });

  return movements.map((movement) => ({
    type: movement.type,
    category: movement.category,
    amount: movement.amount.toNumber(),
    registerId: movement.registerId,
    shiftId: movement.shiftId,
    cashierUserId: movement.shift?.openedByUserId ?? null,
  }));
}
