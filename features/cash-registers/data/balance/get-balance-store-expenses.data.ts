import type { BalanceDataQuery, BalanceStoreExpenseRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Balance Store Expenses Data
 *
 * The store's off-drawer expenses of the period that were not voided (spec
 * §4.14 "gastos fuera de caja", §4.15), by `spentAt` (the day it counts in).
 * With a branch filter, only that branch's expenses: one of the whole store
 * (`branchId` null) belongs to no branch. The table stays empty until stage 18
 * writes it.
 *
 * Read-only, no lock.
 */
export async function getBalanceStoreExpensesData(query: BalanceDataQuery): Promise<BalanceStoreExpenseRow[]> {
  const expenses = await prisma.storeExpense.findMany({
    where: {
      storeId: query.storeId,
      voidedAt: null,
      spentAt: { gte: query.from, lte: query.to },
      ...(query.branchId ? { branchId: query.branchId } : {}),
    },
    select: { category: true, amount: true },
  });

  return expenses.map((expense) => ({ category: expense.category, amount: expense.amount.toNumber() }));
}
