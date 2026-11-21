'use client';

import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { InputField } from '@/features/global/components/form';
import { WithShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import {
  ORDER_CHANNEL_FILTER_OPTIONS,
  ORDER_DEFAULT_SORT,
  ORDER_LIFECYCLE_STATUS_FILTER_OPTIONS,
  ORDER_PAYMENT_STATUS_FILTER_OPTIONS,
} from '@/features/sales/constants';
import type { OrderFiltersProps } from '@/features/sales/types/components';
import type { OrderFilterOptionDefinition } from '@/features/sales/types/order-filter-options.types';
import { cn } from '@/features/shadcn/utils/cn';

export function OrderFilters({ className = '' }: OrderFiltersProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  // Filter params — shallow: false triggers server re-fetch
  const [params, setParams] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      lifecycleStatus: parseAsString.withDefault(''),
      channel: parseAsString.withDefault(''),
      paymentStatus: parseAsString.withDefault(''),
      dateFrom: parseAsString.withDefault(''),
      dateTo: parseAsString.withDefault(''),
      sort: parseAsString.withDefault(ORDER_DEFAULT_SORT),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false },
  );


  const [localSearch, setLocalSearch] = useState(params.search);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(params.lifecycleStatus);


  // Sync local search with URL (browser back/forward)
  useEffect(() => {
    setLocalSearch(params.search);
  }, [params.search]);

  // Debounced search write
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== params.search) {
        startTransition(() => {
          void setParams({ search: localSearch, page: 1 });
        });
      }
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch]);

  const toOptions = (definitions: OrderFilterOptionDefinition[]) =>
    definitions.map(({ value, labelKey }) => ({ value, label: t(labelKey) }));

  const handleStatusChange = (newStatus: string) => {
    startTransition(() => {
      setOptimisticStatus(newStatus);
      void setParams({ lifecycleStatus: newStatus, page: 1 });
    });
  };

  const handlePaymentStatusChange = (newPaymentStatus: string) => {
    startTransition(() => {
      void setParams({ paymentStatus: newPaymentStatus, page: 1 });
    });
  };

  const handleChannelChange = (newChannel: string) => {
    startTransition(() => {
      void setParams({ channel: newChannel, page: 1 });
    });
  };

  const handleClearFilters = () => {
    startTransition(() => {
      void setParams({
        search: '',
        lifecycleStatus: '',
        channel: '',
        paymentStatus: '',
        dateFrom: '',
        dateTo: '',
        sort: ORDER_DEFAULT_SORT,
        page: 1,
      });
    });
    setLocalSearch('');
  };


  const activeFiltersCount = [
    params.search !== '',
    params.lifecycleStatus !== '',
    params.channel !== '',
    params.paymentStatus !== '',
    params.dateFrom !== '',
    params.dateTo !== '',
  ].filter(Boolean).length;

  // F shortcut — open the filters popup
  useEffect(() => {
    const handler = () => setIsFiltersOpen(true);
    document.addEventListener('orders:openFilter', handler);
    return () => document.removeEventListener('orders:openFilter', handler);
  }, []);

  // B shortcut — focus search input (buscar)
  useEffect(() => {
    const handler = () => {
      const input = document.querySelector<HTMLInputElement>('[data-keyboard-search="orders"] input');
      input?.focus();
    };
    document.addEventListener('orders:focusSearch', handler);
    return () => document.removeEventListener('orders:focusSearch', handler);
  }, []);

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex gap-3">
        {/* Left side: Search */}
        <div className="flex flex-1 items-center gap-2">
            <div className="flex-1 md:flex-none md:w-55" data-keyboard-search="orders">
              <WithShortcut letter="B">
                <SearchField
                  label={t('orders.filters.searchLabel')}
                  placeholder={t('orders.filters.searchPlaceholder')}
                  value={localSearch}
                  onValueChange={setLocalSearch}
                  clearLabel={t('orders.filters.searchClearAria')}
                  isPending={isPending}
                />
              </WithShortcut>
            </div>


            <FiltersDialog
              count={activeFiltersCount}
              onClear={handleClearFilters}
              isPending={isPending}
              open={isFiltersOpen}
              onOpenChange={setIsFiltersOpen}
              shortcutLetter="F"
            >
              <FiltersDialogField label={t('orders.filters.statusLabel')}>
                <OptionSelect
                  value={optimisticStatus}
                  onChange={handleStatusChange}
                  options={toOptions(ORDER_LIFECYCLE_STATUS_FILTER_OPTIONS)}
                />
              </FiltersDialogField>
              <FiltersDialogField label={t('orders.filters.paymentStatusLabel')}>
                <OptionSelect
                  value={params.paymentStatus}
                  onChange={handlePaymentStatusChange}
                  options={toOptions(ORDER_PAYMENT_STATUS_FILTER_OPTIONS)}
                />
              </FiltersDialogField>
              <FiltersDialogField label={t('orders.filters.channelLabel')}>
                <OptionSelect
                  value={params.channel}
                  onChange={handleChannelChange}
                  options={toOptions(ORDER_CHANNEL_FILTER_OPTIONS)}
                />
              </FiltersDialogField>
              <FiltersDialogField label={t('orders.filters.dateFromLabel')}>
                <InputField
                  label={t('orders.filters.dateFromLabel')}
                  placeholder=""
                  hideLabel
                  type="date"
                  value={params.dateFrom}
                  max={params.dateTo || undefined}
                  onChange={(e) => void setParams({ dateFrom: e.currentTarget.value, page: 1 })}
                />
              </FiltersDialogField>
              <FiltersDialogField label={t('orders.filters.dateToLabel')}>
                <InputField
                  label={t('orders.filters.dateToLabel')}
                  placeholder=""
                  hideLabel
                  type="date"
                  value={params.dateTo}
                  min={params.dateFrom || undefined}
                  onChange={(e) => void setParams({ dateTo: e.currentTarget.value, page: 1 })}
                />
              </FiltersDialogField>
            </FiltersDialog>

            <ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />
        </div>
      </div>
    </div>
  );
}
