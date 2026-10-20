'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/features/shadcn/utils/cn';

const columnLabelClassName =
  'py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center';

export function ExpiryTrackedColumnHeader() {
  const t = useTranslations('store.productExpiry.trackedSection.columns');

  return (
    <div className="hidden md:grid md:grid-cols-[2fr_80px_120px_220px] xl:grid-cols-[2fr_80px_120px_140px_220px] items-center border-b border-border">
      <span className={cn(columnLabelClassName, 'text-left')}>{t('product')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('batches')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('status')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border hidden xl:block')}>{t('notice')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('actions')}</span>
    </div>
  );
}
