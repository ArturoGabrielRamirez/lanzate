'use client';

import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { cn } from '@/features/shadcn/utils/cn';

const columnLabelClassName =
  'py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center';

export function OrderListColumnHeader() {
  const t = useTranslations('orders.list');

  return (
    <>
      {false && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          padding="sm"
          className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px] items-center"
        >
          <Typography variant="muted" className="text-center">{t('columnOrder')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('columnChannel')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('columnStatus')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('columnPayment')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('columnDate')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('columnActions')}</Typography>
        </BaseSurface>
      )}
      <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px] items-center border-b border-border">
        <span className={cn(columnLabelClassName, 'text-left')}>{t('columnOrder')}</span>
        <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('columnChannel')}</span>
        <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('columnStatus')}</span>
        <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('columnPayment')}</span>
        <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('columnDate')}</span>
        <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('columnActions')}</span>
      </div>
    </>
  );
}
