'use client';

/**
 * BatchFilters Component
 *
 * Filter controls for the batch operations list.
 * Uses nuqs for URL state: status, branchId, and categoryId filters.
 */

import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import type { BatchFiltersProps } from '@/features/product-expiry/types';
import { cn } from '@/features/shadcn/utils/cn';

export function BatchFilters({ className }: BatchFiltersProps) {
  const t = useTranslations('store.productExpiry');
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      status: parseAsString.withDefault(''),
      branchId: parseAsString.withDefault(''),
      categoryId: parseAsString.withDefault(''),
    },
    { shallow: false },
  );

  function handleStatusChange(value: string) {
    startTransition(() => {
      void setParams({ status: value });
    });
  }

  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-center', className)}>
      {/* Status filter */}
      <select
        value={params.status}
        onChange={(e) => handleStatusChange(e.target.value)}
        disabled={isPending}
        className="rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        aria-label={t('filters.statusLabel')}
      >
        <option value="">{t('filters.statusAll')}</option>
        <option value="EXPIRED">{t('filters.statusExpired')}</option>
        <option value="NEAR_EXPIRY">{t('filters.statusNearExpiry')}</option>
        <option value="OK">{t('filters.statusOk')}</option>
      </select>
    </div>
  );
}
