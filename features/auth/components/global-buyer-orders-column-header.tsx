'use client';

import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Typography } from '@/features/global/components/typography/typography/typography';

export function GlobalBuyerOrdersColumnHeader() {
  const t = useTranslations('storefront.myOrders');

  return (
    <BaseSurface
      grainy
      rounded="md"
      variant="muted"
      padding="sm"
      className="hidden md:grid grid-cols-[2fr_1fr_1fr] items-center"
    >
      <Typography variant="muted">{t('columnOrder')}</Typography>
      <Typography variant="muted" className="border-l border-border text-center">{t('columnStatus')}</Typography>
      <Typography variant="muted" className="border-l border-border text-center">{t('columnDate')}</Typography>
    </BaseSurface>
  );
}
