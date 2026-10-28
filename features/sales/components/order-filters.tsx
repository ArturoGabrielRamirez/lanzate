'use client';

import { Filter, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryState, useQueryStates } from 'nuqs';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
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
import { InputField } from '@/features/global/components/form';
import { WithShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { ListLayoutToggle } from '@/features/global/components/list-layout-toggle/list-layout-toggle';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { modalDepth } from '@/features/global/stores/modal-depth';
import type { ListLayout } from '@/features/global/types/list-layout.types';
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
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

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

  // Layout — shallow: true (no server navigation, pure UI preference)
  const [layout, setLayoutParam] = useQueryState(
    'layout',
    parseAsString.withDefault('row'),
  );

  const [localSearch, setLocalSearch] = useState(params.search);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(params.lifecycleStatus);

  // Default to grid on mobile on first mount
  useEffect(() => {
    if (window.innerWidth < 768) {
      void setLayoutParam('grid');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setIsMobileFiltersOpen(false);
  };

  const handleLayoutChange = (newLayout: ListLayout) => {
    void setLayoutParam(newLayout);
  };

  const activeFiltersCount = [
    params.search !== '',
    params.lifecycleStatus !== '',
    params.channel !== '',
    params.paymentStatus !== '',
    params.dateFrom !== '',
    params.dateTo !== '',
  ].filter(Boolean).length;
  const hasActiveFilters = activeFiltersCount > 0;

  // F shortcut — open the filters popup
  useEffect(() => {
    const handler = () => setIsMobileFiltersOpen(true);
    document.addEventListener('orders:openFilter', handler);
    return () => document.removeEventListener('orders:openFilter', handler);
  }, []);

  // Block list navigation shortcuts while the filters popup is open
  useEffect(() => {
    if (isMobileFiltersOpen) {
      modalDepth.push();
      return () => { modalDepth.pop(); };
    }
  }, [isMobileFiltersOpen]);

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
                <InputField
                  label={t('orders.filters.searchLabel')}
                  ariaLabel={t('orders.filters.searchLabel')}
                  hideLabel
                  placeholder={t('orders.filters.searchPlaceholder')}
                  value={localSearch}
                  inputMode="search"
                  onChange={(e) => setLocalSearch(e.currentTarget.value)}
                  className="bg-card! backdrop-blur-xs rounded-[4px]"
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
                        variant="destructive"
                        size="icon-sm"
                        onClick={() => setLocalSearch('')}
                        className="h-8 w-8 p-0 hover:bg-transparent rounded-[4px]"
                        aria-label={t('orders.filters.searchClearAria')}
                      >
                        <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                      </Button>
                    ) : undefined
                  }
                />
              </WithShortcut>
            </div>

            <ListLayoutToggle
              layout={layout as ListLayout}
              onLayoutChange={handleLayoutChange}
              switchToGridLabel={t('orders.filters.switchToGrid')}
              switchToRowLabel={t('orders.filters.switchToRow')}
            />

            {/* Filters popup — bottom drawer on mobile, centered dialog on desktop */}
            <WithShortcut letter="F">
              <Dialog responsive="drawer-mobile" open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="relative h-9 gap-2 px-3 rounded-[4px]"
                    aria-label={t('orders.filters.filterButtonAria')}
                  >
                    <Filter className="h-4 w-4" />
                    <span className="text-xs font-medium">{t('orders.filters.filterButton')}</span>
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
                      <span className="font-semibold text-foreground">
                        {t('orders.filters.filterTitle')}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {hasActiveFilters
                          ? activeFiltersCount === 1
                            ? t('orders.filters.activeFilter', { count: activeFiltersCount })
                            : t('orders.filters.activeFilters', { count: activeFiltersCount })
                          : t('orders.filters.filterNone')}
                      </span>
                    </DialogTitle>
                  </DialogHeader>

                  <div className="flex flex-col gap-3 px-4 md:px-0">
                    {/* Lifecycle status */}
                    <div className="flex flex-col gap-1.5">
                      <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                        {t('orders.filters.statusLabel')}
                      </Typography>
                      <OptionSelect
                        value={optimisticStatus}
                        onChange={handleStatusChange}
                        options={toOptions(ORDER_LIFECYCLE_STATUS_FILTER_OPTIONS)}
                        className="h-9 text-[11px] w-full rounded-[4px]"
                      />
                    </div>

                    {/* Payment status */}
                    <div className="flex flex-col gap-1.5">
                      <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                        {t('orders.filters.paymentStatusLabel')}
                      </Typography>
                      <OptionSelect
                        value={params.paymentStatus}
                        onChange={handlePaymentStatusChange}
                        options={toOptions(ORDER_PAYMENT_STATUS_FILTER_OPTIONS)}
                        className="h-9 text-[11px] w-full rounded-[4px]"
                      />
                    </div>

                    {/* Channel */}
                    <div className="flex flex-col gap-1.5">
                      <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                        {t('orders.filters.channelLabel')}
                      </Typography>
                      <OptionSelect
                        value={params.channel}
                        onChange={handleChannelChange}
                        options={toOptions(ORDER_CHANNEL_FILTER_OPTIONS)}
                        className="h-9 text-[11px] w-full rounded-[4px]"
                      />
                    </div>

                    {/* Date from */}
                    <div className="flex flex-col gap-1.5">
                      <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                        {t('orders.filters.dateFromLabel')}
                      </Typography>
                      <InputField
                        label={t('orders.filters.dateFromLabel')}
                        placeholder=""
                        hideLabel
                        type="date"
                        value={params.dateFrom}
                        onChange={(e) =>
                          void setParams({ dateFrom: e.currentTarget.value, page: 1 })
                        }
                        className="h-9 text-[11px] rounded-[4px]"
                      />
                    </div>

                    {/* Date to */}
                    <div className="flex flex-col gap-1.5">
                      <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                        {t('orders.filters.dateToLabel')}
                      </Typography>
                      <InputField
                        label={t('orders.filters.dateToLabel')}
                        placeholder=""
                        hideLabel
                        type="date"
                        value={params.dateTo}
                        onChange={(e) =>
                          void setParams({ dateTo: e.currentTarget.value, page: 1 })
                        }
                        className="h-9 text-[11px] rounded-[4px]"
                      />
                    </div>
                  </div>

                  <DialogFooter className="px-4 md:px-0">
                    <Button variant="outline" className="rounded-[4px]" onClick={handleClearFilters} disabled={!hasActiveFilters || isPending}>
                      {t('orders.filters.filterClear')}
                    </Button>
                    <DialogClose asChild>
                      <Button className="rounded-[4px]" disabled={isPending}>{t('orders.filters.filterApply')}</Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </WithShortcut>
        </div>
      </div>

      {/* Desktop: active filter badge + status indicator */}
      <div className="hidden md:flex items-center gap-2">
        {hasActiveFilters && (
          <Badge
            variant="secondary"
            className="flex gap-1.5 px-2.5 py-1 font-medium bg-primary/10 text-primary border-primary/20 animate-in fade-in zoom-in-95 duration-300 h-8"
          >
            <Filter className="h-3 w-3" />
            <span className="hidden sm:inline whitespace-nowrap">
              {activeFiltersCount === 1
                ? t('orders.filters.activeFilter', { count: activeFiltersCount })
                : t('orders.filters.activeFilters', { count: activeFiltersCount })}
            </span>
            <span className="sm:hidden">{activeFiltersCount}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-auto px-1 py-0.5 ml-1 hover:bg-primary/20 rounded text-xs"
              aria-label={t('orders.filters.filterClear')}
            >
              <X className="h-3 w-3 mr-1" />
              {t('orders.filters.filterClearShort')}
            </Button>
          </Badge>
        )}

        {(hasActiveFilters || isPending) && (
          <div className="flex items-center gap-2 px-1">
            {hasActiveFilters && !isPending && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                <Typography as="span" variant="eyebrow-sm" weight="bold" className="text-primary">
                  {t('orders.filters.filtered')}
                </Typography>
              </div>
            )}

            {isPending && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                <Typography as="span" variant="eyebrow-sm" weight="bold" className="text-primary">
                  {t('orders.filters.loading')}
                </Typography>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
