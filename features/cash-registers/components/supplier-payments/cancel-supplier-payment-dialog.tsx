'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';

import { cancelSupplierPaymentAction } from '@/features/cash-registers/actions/cancel-supplier-payment.action';
import { cancelSupplierPaymentFormSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import type {
  CancelSupplierPaymentDialogProps,
  CancelSupplierPaymentFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form, InputField } from '@/features/global/components/form';

import type { Resolver } from 'react-hook-form';

/**
 * Cancel Supplier Payment Dialog
 *
 * Cancels a pending supplier payment (spec §4.8). Not a `ConfirmDialog`: the
 * reason is required. It also explains that the money stays in the register
 * (the owner takes it out with "Retiro del dueño" or "Retirar efectivo").
 * Mounted only while open.
 */
export function CancelSupplierPaymentDialog({ payment, onOpenChange, onDone }: CancelSupplierPaymentDialogProps) {
  const tDialog = useTranslations('store.cashRegisters.supplierPayments.cancelDialog');

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title', { supplier: payment.supplierName })}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Form<CancelSupplierPaymentFormValues>
            resolver={yupResolver(cancelSupplierPaymentFormSchema) as unknown as Resolver<CancelSupplierPaymentFormValues>}
            defaultValues={{ reason: '' }}
            formAction={(values) => cancelSupplierPaymentAction({ supplierPaymentId: payment.id, reason: values.reason })}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            successMessage={tDialog('submit')}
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
