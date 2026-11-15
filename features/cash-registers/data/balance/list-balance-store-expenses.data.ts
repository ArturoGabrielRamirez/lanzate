import type { BalanceDataQuery, BalanceStoreExpenseItem } from '@/features/cash-registers/types/cash-registers.types';
import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { prisma } from '@/lib/prisma';

/**
 * List Balance Store Expenses Data
 *
 * Every off-drawer expense of the period (by `spentAt`, the day it counts in)
 * one by one, voided ones included, for the balance's list (stage 18, spec
 * §4.15): newest day first. Same branch rule as `getBalanceStoreExpensesData`:
 * with a branch filter, only that branch's (one of the whole store belongs to
 * no branch). The register and cashier filters don't apply: the screen hides
 * the list with them, as it hides the totals.
 *
 * Read-only, no lock.
 */
export async function listBalanceStoreExpensesData(query: BalanceDataQuery): Promise<BalanceStoreExpenseItem[]> {
  const expenses = await prisma.storeExpense.findMany({
    where: {
      storeId: query.storeId,
      spentAt: { gte: query.from, lte: query.to },
      ...(query.branchId ? { branchId: query.branchId } : {}),
    },
    select: {
      id: true,
      category: true,
      amount: true,
      reason: true,
      description: true,
      receiptUrl: true,
      spentAt: true,
      branchId: true,
      branch: { select: { name: true } },
      voidedAt: true,
      voidReason: true,
    },
    orderBy: [{ spentAt: 'desc' }, { createdAt: 'desc' }],
  });

  return expenses.map((expense) => ({
    id: expense.id,
    category: expense.category,
    amount: expense.amount.toNumber(),
    reason: expense.reason,
    description: expense.description,
    receiptUrl: expense.receiptUrl,
    spentDay: formatDateInTimeZone(expense.spentAt),
    branchId: expense.branchId,
    branchName: expense.branch?.name ?? null,
    voidedAt: expense.voidedAt,
    voidReason: expense.voidReason,
  }));
}
