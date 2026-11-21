"use client";

import { Filter } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { Input } from '@/features/shadcn/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

const ALL_ENTITY_TYPES_VALUE = '__all__';

export function ActivityLogFilters({ className = '' }: { className?: string }) {
  const t = useTranslations('activityLog.filters');
  const tEntity = useTranslations('activityLog.entityTypes');

  const ENTITY_TYPE_OPTIONS = [
    { label: t('allTypes'), value: ALL_ENTITY_TYPES_VALUE },
    ...Object.values(ENTITY_TYPES).map((type) => ({
      label: tEntity(type),
      value: type,
    })),
  ];

  const [isPending, startTransition] = useTransition();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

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

  const handleEntityTypeChange = (value: string) => {
    const next = value === ALL_ENTITY_TYPES_VALUE ? '' : value;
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
    setIsMobileFiltersOpen(false);
  };

  const activeFiltersCount = [
    localSearch !== '',
    params.entityType !== '',
    params.dateFrom !== '',
    params.dateTo !== '',
  ].filter(Boolean).length;

  const hasActiveFilters = activeFiltersCount > 0;

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Search + active filter feedback */}
        <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
          <div className="flex w-full items-center gap-2">
            <div className="flex-1 md:flex-none md:w-55">
              <SearchField
                label={t('searchLabel')}
                placeholder={t('searchPlaceholder')}
                value={localSearch}
                onValueChange={setLocalSearch}
                clearLabel={t('searchClearAria')}
                isPending={isPending}
              />
            </div>

            {/* Filters popup — bottom drawer on mobile, centered dialog on desktop */}
            <Dialog responsive="drawer-mobile" open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="lg"
                  className="relative gap-2 rounded-[4px]"
                  aria-label={t('filterButtonAria')}
                >
                  <Filter className="h-4 w-4" />
                  <span className="text-xs font-medium">{t('filterButton')}</span>
                  {hasActiveFilters ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                      {activeFiltersCount}
                    </span>
                  ) : null}
                </Button>
              </DialogTrigger>

              <DialogContent size="sm" className="pb-4">
                <DialogHeader className="p-0">
                  <DialogTitle className="flex flex-col px-4 py-2 text-sm font-medium text-muted-foreground md:px-0 md:py-0">
                    <span className="font-semibold text-foreground">{t('filterTitle')}</span>
                    <span className="text-xs text-muted-foreground">
                      {hasActiveFilters
                        ? activeFiltersCount === 1
                          ? t('activeFilter', { count: activeFiltersCount })
                          : t('activeFilters', { count: activeFiltersCount })
                        : t('filterNone')}
                    </span>
                  </DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-3 px-4 md:px-0">
                  <div className="flex flex-col gap-1.5">
                    <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                      {t('typeLabel')}
                    </Typography>
                    <Select
                      value={optimisticEntityType === '' ? ALL_ENTITY_TYPES_VALUE : optimisticEntityType}
                      onValueChange={handleEntityTypeChange}
                      disabled={isPending}
                    >
                      <SelectTrigger className="h-9 text-[11px] w-full rounded-[4px]">
                        <SelectValue placeholder={t('allTypes')} />
                      </SelectTrigger>
                      <SelectContent>
                        {ENTITY_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                      {t('dateFromLabel')}
                    </Typography>
                    <Input
                      type="date"
                      value={params.dateFrom}
                      onChange={(e) => handleDateFromChange(e.target.value)}
                      disabled={isPending}
                      aria-label={t('dateFromLabel')}
                      className="h-9 rounded-[4px] bg-card px-3 text-[11px]"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                      {t('dateToLabel')}
                    </Typography>
                    <Input
                      type="date"
                      value={params.dateTo}
                      onChange={(e) => handleDateToChange(e.target.value)}
                      disabled={isPending}
                      aria-label={t('dateToLabel')}
                      className="h-9 rounded-[4px] bg-card px-3 text-[11px]"
                    />
                  </div>
                </div>

                <DialogFooter className="px-4 md:px-0">
                  <Button variant="outline" className="rounded-[4px]" onClick={handleClearFilters} disabled={!hasActiveFilters || isPending}>
                    {t('filterClear')}
                  </Button>
                  <DialogClose asChild>
                    <Button className="rounded-[4px]" disabled={isPending}>{t('filterApply')}</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* Desktop only: on mobile the filters button already shows the count */}
          <div className="hidden md:flex">
            <ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />
          </div>
        </div>
      </div>
    </div>
  );
}
