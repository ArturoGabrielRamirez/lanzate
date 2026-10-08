'use client';

import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Typography } from '@/features/global/components/typography/typography/typography';

export function BillingHistoryColumnHeader() {
  const t = useTranslations('billing.table');

  return (
    <BaseSurface
      grainy
      rounded="md"
      variant="muted"
      padding="sm"
      className="hidden md:grid grid-cols-[1.5fr_1fr_120px] items-center"
    >
      <Typography variant="muted">{t('dateHeader')}</Typography>
      <Typography variant="muted" className="border-l border-border text-center">{t('statusHeader')}</Typography>
      <Typography variant="muted" className="border-l border-border text-center">{t('actionsHeader')}</Typography>
    </BaseSurface>
  );
}
