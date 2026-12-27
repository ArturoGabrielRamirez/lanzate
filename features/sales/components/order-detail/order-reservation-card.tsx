'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { DetailHeroCard } from '@/features/global/components/detail-hero-card';
import { DetailsItem } from '@/features/global/components/details-card/details-item';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { extendOrderReservationAction } from '@/features/sales/actions/extend-order-reservation.action';
import type { OrderReservationCardProps } from '@/features/sales/types/order-detail.types';

/**
 * Order Reservation Card
 *
 * Online orders waiting for payment hold their stock until a deadline
 * (block 3). A side card like the others: the state (active, or expired with the order about to be
 * cancelled) and the deadline as rows, and "Extender reserva" in the footer for whoever can update orders.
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
    <DetailHeroCard
      title={t('sectionTitle')}
      action={
        <Badge variant={expired ? 'danger' : 'info'} size="sm">
          {expired ? t('expiredStatus') : t('activeStatus')}
        </Badge>
      }
      footer={
        canUpdateOrders ? (
          <Button size="sm" variant="outline" onClick={handleExtend} isLoading={isPending}>
            {t('extend')}
          </Button>
        ) : undefined
      }
    >
      <div role={expired ? 'alert' : 'status'} className="flex flex-col">
        <DetailsItem
          label={t('untilLabel')}
          description={expired ? t('expiredHint') : t('hint')}
          value={formatted}
          hideEditButton
        />
      </div>
    </DetailHeroCard>
  );
}
