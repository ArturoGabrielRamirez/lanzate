'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { createStoreExpenseSchema } from '@/features/cash-registers/schemas/store-expense.schema';
import { createStoreExpenseService } from '@/features/cash-registers/services/create-store-expense.service';
import type { StoreExpenseRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Create Store Expense Action
 *
 * Spec §4.15: an expense paid outside any drawer (rent by bank transfer, R7,
 * S5). `can_view_reports` — the owner always passes (§7). The balance page
 * reloads itself after it (`router.refresh()` in the dialog).
 */
export async function createStoreExpenseAction(data: Record<string, unknown>): Promise<ServerResponse<StoreExpenseRow>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await createStoreExpenseSchema.validate(data, { abortEarly: false, stripUnknown: true });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_view_reports');

    const result = await createStoreExpenseService(
      {
        storeId: validated.storeId,
        branchId: validated.branchId,
        category: validated.category,
        amount: validated.amount,
        reason: validated.reason,
        description: validated.description,
        receiptUrl: validated.receiptUrl,
        spentAt: validated.spentAt,
      },
      { userId: dbUser.id },
    );

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.STORE_EXPENSE_CREATED, result);
  });
}
