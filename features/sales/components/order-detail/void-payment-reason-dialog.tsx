'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form, InputField } from '@/features/global/components/form';
import { voidOrderPaymentAction } from '@/features/sales/actions/void-order-payment.action';
import { ClosedShiftAdjustmentNotice } from '@/features/sales/components/order-detail/closed-shift-adjustment-notice';
import { voidOrderPaymentReasonSchema } from '@/features/sales/schemas/order-management.schema';
import type { VoidPaymentReasonDialogProps } from '@/features/sales/types/order-detail.types';
import type { VoidOrderPaymentReasonFormValues } from '@/features/sales/types/order-management.types';

import type { Resolver } from 'react-hook-form';

/**
 * Void Payment Reason Dialog
 *
 * Voiding a payment of an already closed shift (cash registers R6, §4.9,
 * §6.2): only the owner or a supervisor gets here, the reason is mandatory and
 * the dialog warns that it's recorded as an adjustment of that shift. Any
 * other payment is voided with the plain confirmation, as before.
 */
export function VoidPaymentReasonDialog({ orderId, paymentId, closedShift, open, onOpenChange }: VoidPaymentReasonDialogProps) {
  const t = useTranslations('orders');

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ban className="h-5 w-5 text-destructive" />
            {t('detail.actions.voidPayment')}
          </DialogTitle>
          <DialogDescription>{t('detail.actions.voidPaymentConfirmation')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<VoidOrderPaymentReasonFormValues>
            resolver={yupResolver(voidOrderPaymentReasonSchema) as Resolver<VoidOrderPaymentReasonFormValues>}
            formAction={async (data) => voidOrderPaymentAction({ orderId, paymentId, reason: data.reason })}
            onSuccess={() => onOpenChange(false)}
            successMessage={t('detail.actions.voidPaymentSuccess')}
            contentButton={t('detail.actions.voidPayment')}
            footer="dialog"
            submitAction="confirm"
            submitButtonVariant="destructive"
          >
            <div className="space-y-4 py-2">
              <ClosedShiftAdjustmentNotice shift={closedShift} />
              <InputField
                name="reason"
                label={t('detail.cash.adjustmentReasonLabel')}
                placeholder=""
                as="textarea"
                rows={3}
                maxLength={500}
                isRequired
              />
            </div>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
