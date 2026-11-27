'use client';

import { Clock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { extendOrderReservationAction } from '@/features/sales/actions/extend-order-reservation.action';
import type { OrderReservationCardProps } from '@/features/sales/types/order-detail.types';

/**
 * Order Reservation Card
 *
 * Online orders waiting for payment hold their stock until a deadline
 * (block 3). Shows until when — or that it already expired and the order is
 * about to be cancelled — and "Extender reserva" for whoever can update orders.
 */
export function OrderReservationCard({ orderId, expiresAt, expired, canUpdateOrders }: OrderReservationCardProps) {
  const t = useTranslations('orders.detail.reservation');
  const tGlobal = useTranslations();
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();

  const formatted = new Date(expiresAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });

  const handleExtend = () => {
    const unexpectedError = translateMessageKey('global.errors.unexpected', tGlobal, 'Ocurrió un error inesperado');
    startTransition(async () => {
      try {
        const result = await extendOrderReservationAction({ orderId });
        if (result.hasError) toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues));
        else toast.success(translateMessageKey(result.message, tGlobal, unexpectedError));
      } catch {
        toast.error(unexpectedError);
      }
    });
  };

  return (
    <BaseSurface
      variant={expired ? 'destructive' : 'outline'}
      padding="md"
      rounded="control"
      role={expired ? 'alert' : 'status'}
      className="flex items-start gap-3"
    >
      <Clock className={expired ? 'size-5 mt-0.5 shrink-0 text-destructive' : 'size-5 mt-0.5 shrink-0 text-muted-foreground'} />
      <div className="flex flex-1 flex-col gap-2 min-w-0">
        <div className="flex flex-col gap-0.5">
          <Text size="xs" tone="inherit" weight="semibold">{expired ? t('expiredTitle') : t('title', { time: formatted })}</Text>
          <Text size="caption">{expired ? t('expiredHint') : t('hint')}</Text>
        </div>
        {canUpdateOrders && (
          <div>
            <Button size="sm" variant="outline" onClick={handleExtend} isLoading={isPending}>
              {t('extend')}
            </Button>
          </div>
        )}
      </div>
    </BaseSurface>
  );
}
