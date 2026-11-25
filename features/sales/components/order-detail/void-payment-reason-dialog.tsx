'use client';

import { Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ReasonDialog } from '@/features/global/components/dialog/reason-dialog';
import { voidOrderPaymentAction } from '@/features/sales/actions/void-order-payment.action';
import { ClosedShiftAdjustmentNotice } from '@/features/sales/components/order-detail/closed-shift-adjustment-notice';
import { voidOrderPaymentReasonSchema } from '@/features/sales/schemas/order-management.schema';
import type { VoidPaymentReasonDialogProps } from '@/features/sales/types/order-detail.types';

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
    <ReasonDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Ban className="h-5 w-5 text-destructive" />}
      title={t('detail.actions.voidPayment')}
      description={t('detail.actions.voidPaymentConfirmation')}
      reasonLabel={t('detail.cash.adjustmentReasonLabel')}
      maxLength={500}
      schema={voidOrderPaymentReasonSchema}
      submitLabel={t('detail.actions.voidPayment')}
      destructive
      successMessage={t('detail.actions.voidPaymentSuccess')}
      onSubmit={(reason) => voidOrderPaymentAction({ orderId, paymentId, reason })}
    >
      <ClosedShiftAdjustmentNotice shift={closedShift} />
    </ReasonDialog>
  );
}
