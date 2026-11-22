'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { correctCashShiftCountAction } from '@/features/cash-registers/actions/correct-cash-shift-count.action';
import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { correctCashShiftCountFormSchema } from '@/features/cash-registers/schemas/correct-cash-shift-count.schema';
import type { CorrectCountDialogProps, CorrectCountFormValues } from '@/features/cash-registers/types/cash-registers.types';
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
import { formatCurrency } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

/**
 * Correct Count Dialog (stage 13, spec §4.6, §6.3)
 *
 * A supervisor corrects a closed shift's cash count: the new count and why.
 * The original count stays (on the shift) and every correction is listed in
 * the detail with the count it replaced; the latest one is the one in force.
 * Mounted only while open.
 */
export function CorrectCountDialog({ shiftId, currentCountedCash, onOpenChange, onDone }: CorrectCountDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.cashRegisters.correctCountDialog');
  const [isPending, startTransition] = useTransition();

  const methods = useForm<CorrectCountFormValues>({
    // The schema's output has `correctedCountedCash: number`; the field holds null while empty.
    resolver: yupResolver(correctCashShiftCountFormSchema) as unknown as Resolver<CorrectCountFormValues>,
    defaultValues: { correctedCountedCash: null, reason: '' },
  });

  function onSubmit(values: CorrectCountFormValues) {
    startTransition(async () => {
      const result = await correctCashShiftCountAction({
        shiftId,
        correctedCountedCash: values.correctedCountedCash,
        reason: values.reason,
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
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                {currentCountedCash === null
                  ? tDialog('currentNotCounted')
                  : tDialog('current', { amount: formatCurrency(currentCountedCash) })}
              </p>
              <NumberField
                name="correctedCountedCash"
                label={tDialog('amountLabel')}
                prefix="$"
                min={0}
                max={CASH_AMOUNT_MAX}
                step={0.01}
                isRequired
                autoFocus
              />
              <InputField
                name="reason"
                label={tDialog('reasonLabel')}
                placeholder={tDialog('reasonPlaceholder')}
                as="textarea"
                rows={3}
                maxLength={500}
                isRequired
              />

              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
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
