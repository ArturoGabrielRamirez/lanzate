'use client';

/**
 * SaleEventFilters Component
 *
 * Filter controls for the sale events list.
 * Uses nuqs for URL state — status filter + debounced search.
 */

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { InputField } from '@/features/global/components/form';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import type { SaleEventFiltersProps } from '@/features/sale-events/types';
import { cn } from '@/features/shadcn/utils/cn';

export function SaleEventFilters({ className }: SaleEventFiltersProps) {
  const t = useTranslations('store.saleEvents');
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      status: parseAsString.withDefault(''),
    },
    { shallow: false },
  );

  const [localSearch, setLocalSearch] = useState(params.search);

  // Sync local search with URL (browser back/forward)
  useEffect(() => {
    setLocalSearch(params.search);
  }, [params.search]);

  // Debounced search write
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== params.search) {
        startTransition(() => {
          void setParams({ search: localSearch });
        });
      }
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch]);

  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-center', className)}>
      {/* Search */}
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder={t('filters.searchPlaceholder')}
          className="w-full rounded-md border bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Status filter */}
      <select
        value={params.status}
        onChange={(e) => {
          startTransition(() => {
            void setParams({ status: e.target.value });
          });
        }}
        disabled={isPending}
        className="rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <option value="">{t('filters.statusAll')}</option>
        <option value="ACTIVE">{t('filters.statusActive')}</option>
        <option value="PAUSED">{t('filters.statusPaused')}</option>
        <option value="ARCHIVED">{t('filters.statusArchived')}</option>
      </select>
    </div>
  );
}
