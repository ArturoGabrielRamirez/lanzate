'use client';

import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Typography } from '@/features/global/components/typography/typography/typography';

export function OrderListColumnHeader() {
  const t = useTranslations('orders.list');

  return (
    <BaseSurface
      grainy
      rounded="md"
      variant="muted"
      padding="sm"
      className="hidden md:grid grid-cols-[1.5fr_1fr_1.5fr_1fr_1fr_1fr_1fr_80px] items-center"
    >
      <Typography variant="muted" className="text-center">{t('columnOrder')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnChannel')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnCustomer')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnStatus')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnPayment')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnTotal')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnDate')}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t('columnActions')}</Typography>
    </BaseSurface>
  );
}
