'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { voidCashMovementAction } from '@/features/cash-registers/actions/void-cash-movement.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { voidCashMovementFormSchema } from '@/features/cash-registers/schemas/void-cash-movement.schema';
import type {
  VoidCashMovementDialogProps,
  VoidCashMovementFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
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

/**
 * Answers that mean the list is stale (voided in another tab, permission taken
 * away, shift gone): reload it and close, there is nothing left to retry.
 */
const STALE_LIST_ERRORS: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED,
  CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND,
];

/**
 * Void Cash Movement Dialog
 *
 * "Anular" a movement with a reason (spec §4.7, S3). Mounted only while open.
 * The server decides who may void it (the shift's cashier with "Registrar
 * movimientos", the owner or a supervisor; a closed shift, only a supervisor).
 */
export function VoidCashMovementDialog({ movement, nested = false, onOpenChange, onDone }: VoidCashMovementDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.cashRegisters.voidMovementDialog');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const [isPending, startTransition] = useTransition();

  const methods = useForm<VoidCashMovementFormValues>({
    resolver: yupResolver(voidCashMovementFormSchema),
    defaultValues: { reason: '' },
  });

  function onSubmit(values: VoidCashMovementFormValues) {
    startTransition(async () => {
      const result = await voidCashMovementAction({ movementId: movement.id, reason: values.reason });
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
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile" nested={nested}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>
            {tDialog('description', { category: tCategory(movement.category), amount: formatCurrency(movement.amount) })}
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
