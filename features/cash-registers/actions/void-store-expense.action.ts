'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getStoreExpenseStoreIdData } from '@/features/cash-registers/data/store-expense.data';
import { voidStoreExpenseSchema } from '@/features/cash-registers/schemas/store-expense.schema';
import { voidStoreExpenseService } from '@/features/cash-registers/services/void-store-expense.service';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Void Store Expense Action
 *
 * Spec §4.15 `voidStoreExpenseAction({ expenseId, reason })`. Same permission
 * as creating one: `can_view_reports`, the owner always. The store comes from
 * an unlocked read of the expense (it never changes); the service re-checks it
 * in its conditioned `updateMany`.
 */
export async function voidStoreExpenseAction(data: Record<string, unknown>): Promise<ServerResponse<{ expenseId: string }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await voidStoreExpenseSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const storeId = await getStoreExpenseStoreIdData(validated.expenseId);
    if (!storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_view_reports');

    await voidStoreExpenseService({ expenseId: validated.expenseId, storeId, reason: validated.reason }, { userId: dbUser.id });

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.STORE_EXPENSE_VOIDED, { expenseId: validated.expenseId });
  });
}
