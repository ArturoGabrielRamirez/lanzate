import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { storeExpenseExistsData, voidStoreExpenseData } from '@/features/cash-registers/data/store-expense.data';
import type { VoidStoreExpenseInput } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { fireLog } from '@/features/global/utils/fire-log';
import { prisma } from '@/lib/prisma';

/**
 * Void Store Expense Service
 *
 * Spec §4.15. Expenses are never edited (same rule as movements, S3): a
 * mistake is voided with a reason and, if needed, recorded again. Lock order:
 * store KEY SHARE → `updateMany` conditioned on `voidedAt IS NULL` (the
 * `UPDATE`'s own NO KEY UPDATE on the row). Nothing changed: the expense isn't
 * of this store (`errors.cashRegisters.storeExpenseNotFound`) or it was already
 * void (`STORE_EXPENSE_ALREADY_VOIDED`). A voided expense leaves the balance's
 * totals and result, and stays in its list as void.
 */
export async function voidStoreExpenseService(input: VoidStoreExpenseInput, actor: { userId: string }): Promise<void> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const changed = await voidStoreExpenseData(tx, {
      expenseId: input.expenseId,
      storeId: input.storeId,
      voidedByUserId: actor.userId,
      voidReason: input.reason,
    });

    if (changed === 0) {
      const exists = await storeExpenseExistsData(tx, input.expenseId, input.storeId);
      throw new Error(
        exists ? CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_ALREADY_VOIDED : CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND,
      );
    }
  }, STOCK_TRANSACTION_OPTIONS);

  fireLog({
    userId: actor.userId,
    storeId: input.storeId,
    action: ACTIVITY_ACTIONS.STORE_EXPENSE_VOIDED,
    entityType: ENTITY_TYPES.STORE_EXPENSE,
    entityId: input.expenseId,
  });
}
