'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { voidStoreExpenseAction } from '@/features/cash-registers/actions/void-store-expense.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { voidStoreExpenseFormSchema } from '@/features/cash-registers/schemas/store-expense.schema';
import type { VoidStoreExpenseDialogProps, VoidStoreExpenseFormValues } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form/input-field';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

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
  const t = useTranslations();
  const tDialog = useTranslations('store.analytics.balance.storeExpenses.voidDialog');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const [isPending, startTransition] = useTransition();

  const methods = useForm<VoidStoreExpenseFormValues>({
    resolver: yupResolver(voidStoreExpenseFormSchema),
    defaultValues: { reason: '' },
  });

  function onSubmit(values: VoidStoreExpenseFormValues) {
    startTransition(async () => {
      const result = await voidStoreExpenseAction({ expenseId: expense.id, reason: values.reason });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        if (STALE_LIST_ERRORS.includes(result.message)) {
          onDone();
          onOpenChange(false);
        }
        return;
      }
      toast.success(translateMessageKey(result.message, t, tDialog('done')));
      onDone();
      onOpenChange(false);
    });
  }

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

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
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
              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
                <Button type="submit" variant="destructive" disabled={isPending} isLoading={isPending}>
                  {tDialog('submit')}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
