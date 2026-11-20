import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { createStoreExpenseData, isBranchOfStoreData } from '@/features/cash-registers/data/store-expense.data';
import type { CreateStoreExpenseInput, StoreExpenseRow } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { fireLog } from '@/features/global/utils/fire-log';
import { startOfDayInTimeZone } from '@/features/global/utils/time-zone';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Create Store Expense Service
 *
 * Spec §4.15 (hallazgo 9 of review 2). Lock order: store KEY SHARE → with a
 * branch, branch KEY SHARE (`lockOpenBranchForStockData`; archived or of
 * another store → `errors.branch.notFound`) → insert [store, branch]. Without
 * the branch lock an expense could land in a branch archived in the middle;
 * with it, either the expense sees the branch archived, or the archive waits.
 * No cycle: the same order as assigning a pending supplier payment.
 *
 * Needs the release flag (§4.18) but not a mode: an expense paid outside any
 * drawer has nothing to do with whether the store uses registers.
 *
 * `spentAt` is stored as the first instant of its Argentine day, so the
 * balance (which reads whole Argentine days) counts it on that day.
 */
export async function createStoreExpenseService(input: CreateStoreExpenseInput, actor: { userId: string }): Promise<StoreExpenseRow> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    if (input.branchId) {
      const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
      if (!branchOpen || !(await isBranchOfStoreData(tx, input.branchId, input.storeId))) {
        throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
      }
    }

    return createStoreExpenseData(tx, {
      storeId: input.storeId,
      branchId: input.branchId,
      category: input.category,
      amount: input.amount,
      reason: input.reason,
      description: input.description,
      receiptUrl: input.receiptUrl,
      spentAt: startOfDayInTimeZone(input.spentAt),
      createdByUserId: actor.userId,
    });
  }, STOCK_TRANSACTION_OPTIONS);

  fireLog({
    userId: actor.userId,
    storeId: input.storeId,
    action: ACTIVITY_ACTIONS.STORE_EXPENSE_CREATED,
    entityType: ENTITY_TYPES.STORE_EXPENSE,
    entityId: result.id,
    metadata: { category: result.category, amount: result.amount, branchId: result.branchId },
  });

  return result;
}
