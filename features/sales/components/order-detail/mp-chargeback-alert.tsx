'use client';

import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { MP_PORTAL_ACTIVITIES_URL } from '@/features/marketplace/constants/mp-account-dashboard.constants';
import { buttonVariants } from '@/features/shadcn/components/ui/button';
import { cn } from '@/features/shadcn/utils/cn';
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { MpChargebackAlertProps } from '@/features/sales/types/order-detail.types';

export function MpChargebackAlert({ amount, currency, chargebackDate }: MpChargebackAlertProps) {
  const t = useTranslations('orders.detail.chargeback');

  const formattedAmount = formatCurrency(amount, 'es-AR', currency);
  const formattedDate = formatAbsoluteDate(new Date(chargebackDate), 'es-AR');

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
        <a
          href={MP_PORTAL_ACTIVITIES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: 'destructive', size: 'sm' }), 'gap-1.5')}
        >
          <ExternalLink className="size-3.5" />
          {t('cta')}
        </a>
      </div>
    </div>
  );
}
