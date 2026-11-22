'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { cancelSupplierPaymentAction } from '@/features/cash-registers/actions/cancel-supplier-payment.action';
import { cancelSupplierPaymentFormSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import type {
  CancelSupplierPaymentDialogProps,
  CancelSupplierPaymentFormValues,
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
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

/**
 * Cancel Supplier Payment Dialog
 *
 * Cancels a pending supplier payment (spec §4.8). Not a `ConfirmDialog`: the
 * reason is required. It also explains that the money stays in the register
 * (the owner takes it out with "Retiro del dueño" or "Retirar efectivo").
 * Mounted only while open.
 */
export function CancelSupplierPaymentDialog({ payment, onOpenChange, onDone }: CancelSupplierPaymentDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.cashRegisters.supplierPayments.cancelDialog');
  const [isPending, startTransition] = useTransition();

  const methods = useForm<CancelSupplierPaymentFormValues>({
    resolver: yupResolver(cancelSupplierPaymentFormSchema) as unknown as Resolver<CancelSupplierPaymentFormValues>,
    defaultValues: { reason: '' },
  });

  function onSubmit(values: CancelSupplierPaymentFormValues) {
    startTransition(async () => {
      const result = await cancelSupplierPaymentAction({ supplierPaymentId: payment.id, reason: values.reason });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, t, tDialog('submit')));
      onDone();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title', { supplier: payment.supplierName })}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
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
