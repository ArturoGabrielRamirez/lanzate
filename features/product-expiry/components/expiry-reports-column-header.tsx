'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/features/shadcn/utils/cn';

const columnLabelClassName =
  'py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center';

/** Desktop-only column header for /products/expiry/reports — same grid-cols as ExpiryReportCardRow, same visual convention as BranchListColumnHeader/ProductListColumnHeader. */
export function ExpiryReportsColumnHeader() {
  const t = useTranslations('store.productExpiry.reportsPage');

  return (
    <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_1.5fr_160px] items-center border-b border-border">
      <span className={cn(columnLabelClassName, 'text-left')}>{t('colProduct')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('colType')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('colStatus')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('colReportedBy')}</span>
      <span className={cn(columnLabelClassName, 'border-l border-border')}>{t('colActions')}</span>
    </div>
  );
}
