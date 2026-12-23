'use client';

import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { MP_PORTAL_ACTIVITIES_URL } from '@/features/marketplace/constants/mp-account-dashboard.constants';
import type { MpChargebackAlertProps } from '@/features/sales/types/order-detail.types';

export function MpChargebackAlert({ amount, currency, chargebackDate }: MpChargebackAlertProps) {
  const t = useTranslations('orders.detail.chargeback');

  const formattedAmount = formatCurrency(amount, 'es-AR', currency);
  const formattedDate = formatAbsoluteDate(new Date(chargebackDate), 'es-AR');

  return (
    <BaseSurface variant="destructive" padding="md" rounded="control" role="alert" className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="size-5 text-destructive mt-0.5 shrink-0" />
        <div className="flex flex-col gap-1 min-w-0">
          <Text size="xs" tone="destructive" weight="semibold">{t('title')}</Text>
          <Text size="xs">
            {t('description', { amount: formattedAmount, date: formattedDate })}
          </Text>
          <Text size="caption">{t('hint')}</Text>
        </div>
      </div>
      <div className="flex justify-end">
        <Button asChild variant="destructive" size="sm">
          <a href={MP_PORTAL_ACTIVITIES_URL} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            {t('cta')}
          </a>
        </Button>
      </div>
    </BaseSurface>
  );
}
