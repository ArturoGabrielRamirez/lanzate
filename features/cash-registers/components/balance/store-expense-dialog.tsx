'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { FormProvider, useForm, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { createStoreExpenseAction } from '@/features/cash-registers/actions/create-store-expense.action';
import {
  STORE_EXPENSE_CATEGORIES,
  STORE_EXPENSE_DESCRIPTION_MAX_LENGTH,
  STORE_EXPENSE_WHOLE_STORE_VALUE,
} from '@/features/cash-registers/constants/cash-registers.constants';
import { storeExpenseFormSchema } from '@/features/cash-registers/schemas/store-expense.schema';
import type { StoreExpenseDialogProps, StoreExpenseFormValues } from '@/features/cash-registers/types/cash-registers.types';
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
import { NumberField } from '@/features/global/components/form/number-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { MediaField } from '@/features/global/components/media/media-field';
import { MEDIA_CONFIGS } from '@/features/global/types/media.types';
import { deleteMediaFiles } from '@/features/global/utils/media/delete-media-files';
import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/**
 * Store Expense Dialog ("Nuevo gasto", stage 18, spec §4.15, §6.3)
 *
 * An expense paid outside any drawer: branch (or "Toda la tienda"), category
 * (the expense ones but the closing withdrawal), amount, the Argentine day it
 * counts in (today by default, never later), reason, an optional description and an
 * optional photo of the receipt (`MediaField`, upload type `receipt`, in the
 * store's folder). The photo uploads as soon as it is picked; the dialog
 * doesn't send nor close until it finished, and a photo uploaded for an
 * expense that was never recorded is deleted when the dialog closes.
 *
 * Mounted only while open, so it cleans up in its own close handler instead
 * of `useDiscardUnsavedMediaOnClose` (which watches an `isOpen` that goes from
 * true to false in a dialog that stays mounted); the deletion is the same
 * `deleteMediaFiles`.
 */
export function StoreExpenseDialog({ storeId, branches, onOpenChange, onDone }: StoreExpenseDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.analytics.balance.storeExpenses.dialog');
  const tExpenses = useTranslations('store.analytics.balance.storeExpenses');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const [isPending, startTransition] = useTransition();
  const [today] = useState(() => formatDateInTimeZone(new Date()));

  const methods = useForm<StoreExpenseFormValues>({
    // The schema's output has `amount: number`; the field holds null while empty.
    resolver: yupResolver(storeExpenseFormSchema) as unknown as Resolver<StoreExpenseFormValues>,
    defaultValues: {
      branchId: STORE_EXPENSE_WHOLE_STORE_VALUE,
      category: '',
      amount: null,
      spentAt: today,
      reason: '',
      description: '',
      receipt: [],
    },
  });

  const branchOptions = [
    { value: STORE_EXPENSE_WHOLE_STORE_VALUE, label: tExpenses('wholeStore') },
    ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
  ];
  const categoryOptions = STORE_EXPENSE_CATEGORIES.map((category) => ({ value: category, label: tCategory(category) }));

  /**
   * Closing without recording (cancel, Escape, a click outside): the photo
   * already uploaded is left without an expense, so it is deleted. Not while
   * the expense is being recorded: it may end up pointing at that photo. Nor
   * while the photo is still uploading: the upload would finish after the
   * dialog is gone and leave the file without an expense (review 1, hallazgo
   * 2), so it says to wait, like submitting does. A recorded expense closes
   * through `onOpenChange` directly, keeping it.
   */
  function handleOpenChange(open: boolean) {
    if (!open && isPending) return;
    if (!open) {
      const receipt = methods.getValues('receipt') ?? [];
      // `local` too: with an entity id the upload starts as soon as the photo
      // is picked, and the form value may not show `uploading` yet.
      if (receipt.some((item) => item.status === 'uploading' || item.status === 'local')) {
        toast.error(tDialog('receiptUploading'));
        return;
      }
      const uploaded = receipt.filter((item) => item.status === 'uploaded');
      void deleteMediaFiles(uploaded.map((item) => ({ url: item.url, uploadType: 'receipt' })));
    }
    onOpenChange(open);
  }

  function onSubmit(values: StoreExpenseFormValues) {
    const receipt = values.receipt ?? [];
    if (receipt.some((item) => item.status === 'uploading' || item.status === 'local')) {
      toast.error(tDialog('receiptUploading'));
      return;
    }
    const receiptUrl = receipt.find((item) => item.status === 'uploaded')?.url ?? null;

    startTransition(async () => {
      const result = await createStoreExpenseAction({
        storeId,
        branchId: values.branchId === STORE_EXPENSE_WHOLE_STORE_VALUE ? null : values.branchId,
        category: values.category,
        amount: values.amount,
        spentAt: values.spentAt,
        reason: values.reason,
        description: values.description,
        receiptUrl,
      });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, t, tDialog('done')));
      onDone();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectField name="branchId" label={tDialog('branchLabel')} options={branchOptions} isRequired />
                <SelectField
                  name="category"
                  label={tDialog('categoryLabel')}
                  placeholder={tDialog('categoryPlaceholder')}
                  options={categoryOptions}
                  isRequired
                />
                <NumberField
                  name="amount"
                  label={tDialog('amountLabel')}
                  prefix="$"
                  min={0}
                  max={ORDER_MAX_TOTAL}
                  step={0.01}
                  isRequired
                />
                <InputField
                  name="spentAt"
                  type="date"
                  max={today}
                  label={tDialog('spentAtLabel')}
                  placeholder={tDialog('spentAtLabel')}
                  description={tDialog('spentAtDescription')}
                  isRequired
                />
              </div>
              <InputField
                name="reason"
                label={tDialog('reasonLabel')}
                placeholder={tDialog('reasonPlaceholder')}
                maxLength={500}
                isRequired
              />
              <InputField
                name="description"
                label={tDialog('descriptionLabel')}
                placeholder={tDialog('descriptionPlaceholder')}
                as="textarea"
                rows={2}
                maxLength={STORE_EXPENSE_DESCRIPTION_MAX_LENGTH}
              />
              <MediaField
                name="receipt"
                control={methods.control}
                config={{ ...MEDIA_CONFIGS.receipt, entityId: storeId }}
                enableCamera
                disabled={isPending}
                label={tDialog('receiptLabel')}
              />

              <DialogFooter>
                <CancelButton type="button" onClick={() => handleOpenChange(false)} disabled={isPending} />
                <Button type="submit" disabled={isPending} isLoading={isPending}>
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
