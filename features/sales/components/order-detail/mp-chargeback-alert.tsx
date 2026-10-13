'use client';

import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { MpChargebackAlertProps } from '@/features/sales/types/order-detail.types';

const MP_CHARGEBACKS_URL = 'https://www.mercadopago.com.ar/chargebacks';

export function MpChargebackAlert({ amount, currency, chargebackDate }: MpChargebackAlertProps) {
  const t = useTranslations('orders.detail.chargeback');

  const formattedAmount = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount);

  const formattedDate = new Date(chargebackDate).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="size-5 text-destructive mt-0.5 shrink-0" />
        <div className="flex flex-col gap-1 min-w-0">
          <p className="font-semibold text-sm text-destructive">{t('title')}</p>
          <p className="text-sm text-muted-foreground">
            {t('description', { amount: formattedAmount, date: formattedDate })}
          </p>
          <p className="text-xs text-muted-foreground">{t('hint')}</p>
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          variant="destructive"
          size="sm"
          asChild
        >
          <a href={MP_CHARGEBACKS_URL} target="_blank" rel="noopener noreferrer" className="gap-1.5 flex items-center">
            <ExternalLink className="size-3.5" />
            {t('cta')}
          </a>
        </Button>
      </div>
    </div>
  );
}
