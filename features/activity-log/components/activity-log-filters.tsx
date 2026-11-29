"use client";

import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import type { ActivityLogFiltersProps } from '@/features/activity-log/types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { InputField } from '@/features/global/components/form';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';

export function ActivityLogFilters({ trailing }: ActivityLogFiltersProps) {
  const t = useTranslations('activityLog.filters');
  const tEntity = useTranslations('activityLog.entityTypes');

  const ENTITY_TYPE_OPTIONS = [
    { label: t('allTypes'), value: '' },
    ...Object.values(ENTITY_TYPES).map((type) => ({
      label: tEntity(type),
      value: type,
    })),
  ];

  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      search: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.SEARCH),
      entityType: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.ENTITY_TYPE),
      dateFrom: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_FROM),
      dateTo: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_TO),
      page: parseAsInteger.withDefault(ACTIVITY_LOG_DEFAULTS.PAGE),
    },
    { shallow: false },
  );

  const [localSearch, setLocalSearch] = useState(params.search);
  const [optimisticEntityType, setOptimisticEntityType] = useOptimistic(params.entityType);

  useEffect(() => {
    setLocalSearch(params.search);
  }, [params.search]);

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

  const handleEntityTypeChange = (next: string) => {
    startTransition(() => {
      setOptimisticEntityType(next);
      void setParams({ entityType: next, page: 1 });
    });
  };

  const handleDateFromChange = (value: string) => {
    startTransition(() => {
      void setParams({ dateFrom: value, page: 1 });
    });
  };

  const handleDateToChange = (value: string) => {
    startTransition(() => {
      void setParams({ dateTo: value, page: 1 });
    });
  };

  const handleClearFilters = () => {
    setLocalSearch('');
    startTransition(() => {
      setOptimisticEntityType('');
      void setParams({ search: '', entityType: '', dateFrom: '', dateTo: '', page: 1 });
    });
  };

  const activeFiltersCount = [
    localSearch !== '',
    params.entityType !== '',
    params.dateFrom !== '',
    params.dateTo !== '',
  ].filter(Boolean).length;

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
          <FiltersDialogField label={t('typeLabel')}>
            <OptionSelect
              value={optimisticEntityType}
              onChange={handleEntityTypeChange}
              options={ENTITY_TYPE_OPTIONS}
              disabled={isPending}
              menuClassName="max-h-72 overflow-y-auto"
            />
          </FiltersDialogField>
          <FiltersDialogField label={t('dateFromLabel')}>
            <InputField
              label={t('dateFromLabel')}
              placeholder=""
              hideLabel
              type="date"
              value={params.dateFrom}
              max={params.dateTo || undefined}
              onChange={(e) => handleDateFromChange(e.currentTarget.value)}
              disabled={isPending}
            />
          </FiltersDialogField>
          <FiltersDialogField label={t('dateToLabel')}>
            <InputField
              label={t('dateToLabel')}
              placeholder=""
              hideLabel
              type="date"
              value={params.dateTo}
              min={params.dateFrom || undefined}
              onChange={(e) => handleDateToChange(e.currentTarget.value)}
              disabled={isPending}
            />
          </FiltersDialogField>
        </FiltersDialog>
      }
      activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />}
      trailing={trailing}
    />
  );
}
