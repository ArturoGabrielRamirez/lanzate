'use client';

/**
 * SaleEventFilters Component
 *
 * Filter controls for the sale events list.
 * Uses nuqs for URL state — status filter + debounced search.
 */

import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { SaleEventStatusSelect } from '@/features/sale-events/components/sale-event-status-select';
import type { SaleEventFiltersProps } from '@/features/sale-events/types';
import { cn } from '@/features/shadcn/utils/cn';

export function SaleEventFilters({ className }: SaleEventFiltersProps) {
  const t = useTranslations('store.saleEvents.filters');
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

  const handleStatusChange = (newStatus: string) => {
    startTransition(() => {
      void setParams({ status: newStatus });
    });
  };

  return (
    <div className={cn('flex w-full flex-col gap-3 sm:flex-row sm:items-center', className)}>
      <div className="flex-1 md:flex-none md:w-55">
        <InputField
          label={t('searchLabel')}
          ariaLabel={t('searchLabel')}
          hideLabel
          placeholder={t('searchPlaceholder')}
          value={localSearch}
          inputMode="search"
          onChange={(e) => setLocalSearch(e.currentTarget.value)}
          className="bg-card! backdrop-blur-xs"
          inputClassName="text-xs md:text-xs"
          startIcon={
            <Search
              className={cn(
                'h-4 w-4 text-muted-foreground transition-colors',
                isPending && 'text-primary animate-pulse',
              )}
            />
          }
          endIcon={
            localSearch ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setLocalSearch('')}
                className="h-8 w-8 p-0 hover:bg-transparent"
                aria-label={t('searchClearAria')}
              >
                <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
              </Button>
            ) : undefined
          }
        />
      </div>

      <SaleEventStatusSelect value={params.status} onChange={handleStatusChange} className="md:w-37.5" />
    </div>
  );
}
