'use client';

import { useTranslations } from 'next-intl';

import { voidStoreExpenseAction } from '@/features/cash-registers/actions/void-store-expense.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { voidStoreExpenseFormSchema } from '@/features/cash-registers/schemas/store-expense.schema';
import type { VoidStoreExpenseDialogProps } from '@/features/cash-registers/types/cash-registers.types';
import { ReasonDialog } from '@/features/global/components/dialog/reason-dialog';
import { formatCurrency } from '@/features/global/utils/format-currency';

/** Answers that mean the list is stale (voided in another tab, gone): reload it and close. */
const STALE_LIST_ERRORS: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_ALREADY_VOIDED,
  CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND,
];

/**
 * Void Store Expense Dialog (stage 18, spec §4.15)
 *
 * "Anular" an off-drawer expense with a reason: expenses are never edited. It
 * stops counting in the balance and stays in the list as void. Mounted only
 * while open; same shape as `VoidCashMovementDialog`.
 */
export function VoidStoreExpenseDialog({ expense, onOpenChange, onDone }: VoidStoreExpenseDialogProps) {
  const tDialog = useTranslations('store.analytics.balance.storeExpenses.voidDialog');
  const tCategory = useTranslations('store.cashRegisters.categories');

  return (
    <ReasonDialog
      open
      onOpenChange={onOpenChange}
      title={tDialog('title')}
      description={tDialog('description', { category: tCategory(expense.category), amount: formatCurrency(expense.amount) })}
      reasonLabel={tDialog('reasonLabel')}
      reasonPlaceholder={tDialog('reasonPlaceholder')}
      maxLength={500}
      schema={voidStoreExpenseFormSchema}
      submitLabel={tDialog('submit')}
      destructive
      successMessage={tDialog('done')}
      onSubmit={async (reason) => {
        const result = await voidStoreExpenseAction({ expenseId: expense.id, reason });
        if (result.hasError && STALE_LIST_ERRORS.includes(result.message)) {
          onDone();
          onOpenChange(false);
        }
        return result;
      }}
      onSuccess={onDone}
    />
  );
}
