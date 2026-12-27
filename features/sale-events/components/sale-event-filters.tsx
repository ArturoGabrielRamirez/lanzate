'use client';

/**
 * SaleEventFilters Component
 *
 * Toolbar of the sale events list (ListToolbar): the debounced search, the Filters dialog with the
 * status and the sort order, the shared ActiveFiltersBadge and, at the end, the page's main button.
 * Uses nuqs for URL state; every change goes back to the first page.
 */

import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { SALE_EVENT_DEFAULT_PAGE, SALE_EVENT_DEFAULT_SORT } from '@/features/sale-events/constants';
import type { SaleEventFiltersProps } from '@/features/sale-events/types';

export function SaleEventFilters({ primaryAction }: SaleEventFiltersProps) {
  const t = useTranslations('store.saleEvents.filters');
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      status: parseAsString.withDefault(''),
      sort: parseAsString.withDefault(SALE_EVENT_DEFAULT_SORT),
      page: parseAsInteger.withDefault(SALE_EVENT_DEFAULT_PAGE),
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
          void setParams({ search: localSearch, page: SALE_EVENT_DEFAULT_PAGE });
        });
      }
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch]);

  const handleStatusChange = (newStatus: string) => {
    startTransition(() => {
      void setParams({ status: newStatus, page: SALE_EVENT_DEFAULT_PAGE });
    });
  };

  const handleSortChange = (newSort: string) => {
    startTransition(() => {
      void setParams({ sort: newSort, page: SALE_EVENT_DEFAULT_PAGE });
    });
  };

  const activeFiltersCount = [
    params.search !== '',
    params.status !== '',
    params.sort !== SALE_EVENT_DEFAULT_SORT,
  ].filter(Boolean).length;

  const handleClearFilters = () => {
    setLocalSearch('');
    startTransition(() => {
      void setParams({ search: '', status: '', sort: SALE_EVENT_DEFAULT_SORT, page: SALE_EVENT_DEFAULT_PAGE });
    });
  };

  return (
    <ListToolbar
      search={
        <div className="min-w-0 flex-1 md:w-55 md:flex-none">
          <SearchField
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            value={localSearch}
            onValueChange={setLocalSearch}
            clearLabel={t('searchClearAria')}
            isPending={isPending}
          />
        </div>
      }
      filters={
        <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending}>
          <FiltersDialogField label={t('statusLabel')}>
            <OptionSelect
              value={params.status}
              onChange={handleStatusChange}
              options={[
                { value: '', label: t('statusAll') },
                { value: 'ACTIVE', label: t('statusActive') },
                { value: 'PAUSED', label: t('statusPaused') },
                { value: 'ARCHIVED', label: t('statusArchived') },
              ]}
            />
          </FiltersDialogField>
          <FiltersDialogField label={t('sortLabel')}>
            <OptionSelect
              value={params.sort}
              onChange={handleSortChange}
              menuClassName="w-56"
              options={[
                { value: 'createdAt-desc', label: t('sortNewest') },
                { value: 'startAt-asc', label: t('sortStartAt') },
                { value: 'endAt-asc', label: t('sortEndAt'), description: t('sortEndAtDescription') },
                { value: 'name-asc', label: t('sortName') },
              ]}
            />
          </FiltersDialogField>
        </FiltersDialog>
      }
      activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />}
      primaryAction={primaryAction}
    />
  );
}
