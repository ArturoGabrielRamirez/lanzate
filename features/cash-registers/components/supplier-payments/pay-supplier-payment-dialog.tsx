'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useForm, useWatch, type Resolver } from 'react-hook-form';

import { paySupplierPaymentAction } from '@/features/cash-registers/actions/pay-supplier-payment.action';
import { paySupplierPaymentFormSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import type {
  PaySupplierPaymentDialogProps,
  PaySupplierPaymentFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form } from '@/features/global/components/form/Form';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/**
 * Pay Supplier Payment Dialog
 *
 * "Pagar" a pending supplier payment (spec §4.8, §6.1): how much was paid
 * (starts at the assigned amount), an optional reason, and a live note when
 * the amount differs from the assigned one (the owner gets an alert).
 * Mounted only while open. If the server refuses, the error shows and the
 * dialog stays.
 */
export function PaySupplierPaymentDialog({ payment, nested = false, onOpenChange, onDone }: PaySupplierPaymentDialogProps) {
  const tDialog = useTranslations('store.cashRegisters.supplierPayments.payDialog');

  const methods = useForm<PaySupplierPaymentFormValues>({
    // The schema's output has `paidAmount: number`; the field holds null while empty.
    resolver: yupResolver(paySupplierPaymentFormSchema) as unknown as Resolver<PaySupplierPaymentFormValues>,
    defaultValues: { paidAmount: payment.assignedAmount, reason: '' },
  });

  const paidAmount = useWatch({ control: methods.control, name: 'paidAmount' });
  const difference =
    paidAmount === null || paidAmount === undefined ? 0 : Math.round((paidAmount - payment.assignedAmount) * 100) / 100;

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile" nested={nested}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title', { supplier: payment.supplierName })}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<PaySupplierPaymentFormValues>
            methods={methods}
            className="py-2"
            formAction={(values) =>
              paySupplierPaymentAction({
                supplierPaymentId: payment.id,
                paidAmount: values.paidAmount,
                reason: values.reason,
              })
            }
            successMessage={tDialog('submit')}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            footer="dialog"
            submitAction="confirm"
            contentButton={tDialog('submit')}
            onCancel={() => onOpenChange(false)}
          >
              <p className="text-sm text-muted-foreground">
                {tDialog('assignedLabel', { amount: formatCurrency(payment.assignedAmount) })}
              </p>
              <NumberField
                name="paidAmount"
                label={tDialog('paidLabel')}
                prefix="$"
                min={0}
                max={ORDER_MAX_TOTAL}
                step={0.01}
                isRequired
                autoFocus
              />
              {difference > 0 && (
                <p className="text-sm text-muted-foreground">{tDialog('morePaid', { amount: formatCurrency(difference) })}</p>
              )}
              {difference < 0 && (
                <p className="text-sm text-muted-foreground">{tDialog('lessPaid', { amount: formatCurrency(-difference) })}</p>
              )}
              <InputField
                name="reason"
                label={tDialog('reasonLabel')}
                placeholder={tDialog('reasonPlaceholder')}
                as="textarea"
                rows={3}
                maxLength={500}
              />
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
