'use client';

import { useTranslations } from 'next-intl';

import { cancelSupplierPaymentAction } from '@/features/cash-registers/actions/cancel-supplier-payment.action';
import { cancelSupplierPaymentFormSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import type { CancelSupplierPaymentDialogProps } from '@/features/cash-registers/types/cash-registers.types';
import { ReasonDialog } from '@/features/global/components/dialog/reason-dialog';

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
    <ReasonDialog
      open
      onOpenChange={onOpenChange}
      title={tDialog('title', { supplier: payment.supplierName })}
      description={tDialog('description')}
      reasonLabel={tDialog('reasonLabel')}
      reasonPlaceholder={tDialog('reasonPlaceholder')}
      maxLength={500}
      schema={cancelSupplierPaymentFormSchema}
      submitLabel={tDialog('submit')}
      destructive
      successMessage={tDialog('submit')}
      onSubmit={(reason) => cancelSupplierPaymentAction({ supplierPaymentId: payment.id, reason })}
      onSuccess={onDone}
    />
  );
}
