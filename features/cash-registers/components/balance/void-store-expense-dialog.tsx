'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';

import { voidStoreExpenseAction } from '@/features/cash-registers/actions/void-store-expense.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { voidStoreExpenseFormSchema } from '@/features/cash-registers/schemas/store-expense.schema';
import type { VoidStoreExpenseDialogProps, VoidStoreExpenseFormValues } from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form, InputField } from '@/features/global/components/form';
import { formatCurrency } from '@/features/global/utils/format-currency';

import type { Resolver } from 'react-hook-form';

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
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>
            {tDialog('description', { category: tCategory(expense.category), amount: formatCurrency(expense.amount) })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Form<VoidStoreExpenseFormValues>
            resolver={yupResolver(voidStoreExpenseFormSchema) as Resolver<VoidStoreExpenseFormValues>}
            defaultValues={{ reason: '' }}
            formAction={async (values) => {
              const result = await voidStoreExpenseAction({ expenseId: expense.id, reason: values.reason });
              if (result.hasError && STALE_LIST_ERRORS.includes(result.message)) {
                onDone();
                onOpenChange(false);
              }
              return result;
            }}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            successMessage={tDialog('done')}
            contentButton={tDialog('submit')}
            footer="dialog"
            submitAction="confirm"
            submitButtonVariant="destructive"
          >
            <InputField
              name="reason"
              label={tDialog('reasonLabel')}
              placeholder={tDialog('reasonPlaceholder')}
              as="textarea"
              rows={3}
              maxLength={500}
              isRequired
              autoFocus
            />
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
