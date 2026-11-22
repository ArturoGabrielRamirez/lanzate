'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { assignSupplierPaymentAction } from '@/features/cash-registers/actions/assign-supplier-payment.action';
import { updateSupplierPaymentAction } from '@/features/cash-registers/actions/update-supplier-payment.action';
import { CashSupplierNameField } from '@/features/cash-registers/components/pos/cash-supplier-name-field';
import { supplierPaymentFormSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import type {
  SupplierPaymentFormDialogProps,
  SupplierPaymentFormValues,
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
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/**
 * Supplier Payment Form Dialog
 *
 * Assign a supplier payment on a register, or correct a pending one (spec
 * §4.8, §6.3): supplier (with suggestions), amount and note. Only when
 * assigning, "La plata entra ahora" also puts the money into the register,
 * with a line saying what that means for a free register or one in use.
 * Mounted only while open (the parent keys it by target).
 */
export function SupplierPaymentFormDialog({ storeId, target, onOpenChange, onDone }: SupplierPaymentFormDialogProps) {
  const t = useTranslations();
  const tAssign = useTranslations('store.cashRegisters.supplierPayments.assignDialog');
  const tEdit = useTranslations('store.cashRegisters.supplierPayments.editDialog');
  const [isPending, startTransition] = useTransition();

  const isAssign = target.kind === 'assign';

  const methods = useForm<SupplierPaymentFormValues>({
    // The schema's output has `assignedAmount: number`; the field holds null while empty.
    resolver: yupResolver(supplierPaymentFormSchema) as unknown as Resolver<SupplierPaymentFormValues>,
    defaultValues:
      target.kind === 'edit'
        ? {
            supplierName: target.payment.supplierName,
            assignedAmount: target.payment.assignedAmount,
            note: target.payment.note ?? '',
            contributeNow: false,
          }
        : { supplierName: '', assignedAmount: null, note: '', contributeNow: false },
  });

  function onSubmit(values: SupplierPaymentFormValues) {
    startTransition(async () => {
      const fields = { supplierName: values.supplierName, assignedAmount: values.assignedAmount, note: values.note };
      const result =
        target.kind === 'assign'
          ? await assignSupplierPaymentAction({ ...fields, registerId: target.register.id, contributeNow: values.contributeNow })
          : await updateSupplierPaymentAction({ ...fields, supplierPaymentId: target.payment.id });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, t, isAssign ? tAssign('submit') : tEdit('submit')));
      onDone();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{isAssign ? tAssign('title') : tEdit('title')}</DialogTitle>
          <DialogDescription>
            {target.kind === 'assign' ? tAssign('description', { register: target.register.name }) : tEdit('description')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              <CashSupplierNameField storeId={storeId} name="supplierName" label={tAssign('supplierLabel')} />
              <NumberField
                name="assignedAmount"
                label={tAssign('amountLabel')}
                prefix="$"
                min={0}
                max={ORDER_MAX_TOTAL}
                step={0.01}
                isRequired
              />
              <InputField
                name="note"
                label={tAssign('noteLabel')}
                placeholder={tAssign('notePlaceholder')}
                as="textarea"
                rows={2}
                maxLength={500}
              />
              {target.kind === 'assign' && (
                <div className="space-y-1">
                  <CheckboxField name="contributeNow" label={tAssign('contributeNowLabel')} />
                  <p className="text-xs text-muted-foreground">
                    {target.register.status === 'IN_USE' ? tAssign('contributeNowInUse') : tAssign('contributeNowFree')}
                  </p>
                </div>
              )}

              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
                <Button type="submit" disabled={isPending} isLoading={isPending}>
                  {isAssign ? tAssign('submit') : tEdit('submit')}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
