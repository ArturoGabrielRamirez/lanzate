'use client';

import { ArrowLeftRight, Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { safeTranslate, translateMessageKey } from '@/features/global/utils/translate-message-key';
import { voidOrderPaymentAction } from '@/features/sales/actions/void-order-payment.action';
import { ChangePaymentMethodDialog } from '@/features/sales/components/order-detail/change-payment-method-dialog';
import { VoidPaymentReasonDialog } from '@/features/sales/components/order-detail/void-payment-reason-dialog';
import type { PaymentActionsProps } from '@/features/sales/types/order-detail.types';

/**
 * "Cambiar método" and "Anular pago" of one payment, with the dialogs they open: they live in the
 * footer of the payments card, not inside the row. With several payments each gets its method name
 * in the button so it is clear which one it acts on.
 */
export function PaymentActions({
  payment,
  currency,
  orderId,
  branchPaymentMethods,
  flags,
  methodLabel,
}: PaymentActionsProps) {
  const t = useTranslations('orders');
  const tGlobal = useTranslations();
  const [changeOpen, setChangeOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { canChange, canVoid, shiftAccess } = flags;

  const handleVoidConfirm = () => {
    const unexpectedError = safeTranslate(tGlobal, 'global.errors.unexpected', 'Ocurrió un error inesperado');
    const toastId = toast.loading(safeTranslate(tGlobal, 'global.loading', 'Cargando...'));

    startTransition(async () => {
      try {
        const result = await voidOrderPaymentAction({ orderId, paymentId: payment.id });
        if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues), { id: toastId });
        } else {
          toast.success(t('detail.actions.voidPaymentSuccess'), { id: toastId });
          setVoidOpen(false);
        }
      } catch {
        toast.error(unexpectedError, { id: toastId });
      }
    });
  };

  const suffix = methodLabel ? ` · ${methodLabel}` : '';

  return (
    <>
      {canVoid && (
        <Button
          variant="destructive"
          size="sm"
          onClick={() => setVoidOpen(true)}
          disabled={isPending}
          startIcon={<Ban />}
        >
          {t('detail.actions.voidPayment')}{suffix}
        </Button>
      )}
      {canChange && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setChangeOpen(true)}
          disabled={isPending}
          startIcon={<ArrowLeftRight />}
        >
          {t('detail.actions.changePaymentMethod')}{suffix}
        </Button>
      )}

      {canVoid && shiftAccess.closedShift && (
        <VoidPaymentReasonDialog
          orderId={orderId}
          paymentId={payment.id}
          closedShift={shiftAccess.closedShift}
          open={voidOpen}
          onOpenChange={setVoidOpen}
        />
      )}

      {canVoid && !shiftAccess.closedShift && (
        <ConfirmDialog
          open={voidOpen}
          onOpenChange={setVoidOpen}
          title={t('detail.actions.voidPayment')}
          description={t('detail.actions.voidPaymentConfirmation')}
          confirmLabel={t('detail.actions.voidPayment')}
          variant="destructive"
          isPending={isPending}
          onConfirm={handleVoidConfirm}
        />
      )}

      {canChange && (
        <ChangePaymentMethodDialog
          orderId={orderId}
          payment={payment}
          currency={currency}
          open={changeOpen}
          onOpenChange={setChangeOpen}
          branchPaymentMethods={branchPaymentMethods}
          closedShift={shiftAccess.closedShift}
        />
      )}
    </>
  );
}
