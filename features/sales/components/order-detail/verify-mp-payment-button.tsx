'use client';

import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { verifyOrderMpPaymentAction } from '@/features/sales/actions/verify-order-mp-payment.action';
import type { VerifyMpPaymentButtonProps } from '@/features/sales/types/order-detail.types';

/**
 * "Verificar pago" (block 1): asks MercadoPago for this order's payments now,
 * for when its notification never arrived. Shown while a MercadoPago payment
 * of the order is still pending; the action revalidates the page when it pays.
 */
export function VerifyMpPaymentButton({ orderId }: VerifyMpPaymentButtonProps) {
  const t = useTranslations('orders.detail.actions');
  const tGlobal = useTranslations();
  const [isPending, startTransition] = useTransition();

  const handleVerify = () => {
    const unexpectedError = translateMessageKey('global.errors.unexpected', tGlobal, 'Ocurrió un error inesperado');
    startTransition(async () => {
      try {
        const result = await verifyOrderMpPaymentAction({ orderId });
        const message = translateMessageKey(result.message, tGlobal, unexpectedError);
        if (result.hasError) toast.error(message);
        else if (result.payload?.paid) toast.success(message);
        else toast.info(message);
      } catch {
        toast.error(unexpectedError);
      }
    });
  };

  return (
    <Button size="sm" variant="outline" onClick={handleVerify} isLoading={isPending} startIcon={<RefreshCw />}>
      {t('verifyMpPayment')}
    </Button>
  );
}
