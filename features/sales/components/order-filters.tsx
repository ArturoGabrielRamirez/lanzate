'use client';

import { Filter, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form';
import { ListLayoutToggle } from '@/features/global/components/list-layout-toggle/list-layout-toggle';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { OrderLifecycleStatusSelect } from '@/features/sales/components/order-lifecycle-status-select';
import type { OrderFiltersProps } from '@/features/sales/types/components';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer';
import { cn } from '@/features/shadcn/utils/cn';

export function OrderFilters({
  search,
  lifecycleStatus,
  layout,
  onSearchChange,
  onLifecycleStatusChange,
  onLayoutChange,
  onClearFilters,
  isPending: parentIsPending,
  className = '',
}: OrderFiltersProps) {
  const t = useTranslations();
  const [localSearch, setLocalSearch] = useState(search);
  const [isPending, startTransition] = useTransition();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(lifecycleStatus);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== search) {
        startTransition(() => {
          onSearchChange(localSearch);
        });
      }
    }, DEBOUNCE_SEARCH);

    return () => clearTimeout(timer);
  }, [localSearch, search, onSearchChange]);

  const handleStatusChange = (newStatus: string) => {
    startTransition(() => {
      setOptimisticStatus(newStatus);
      onLifecycleStatusChange(newStatus);
    });
  };

  const activeFiltersCount = [search !== '', lifecycleStatus !== ''].filter(Boolean).length;
  const hasActiveFilters = activeFiltersCount > 0;

  const handleClearFilters = () => {
    onClearFilters();
    setIsMobileFiltersOpen(false);
  };

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left side: Search + active filters feedback */}
        <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
          <div className="flex w-full items-center gap-2">
            <div className="flex-1 md:flex-none md:w-55">
              <InputField
                label={t('orders.filters.searchLabel')}
                ariaLabel={t('orders.filters.searchLabel')}
                hideLabel
                placeholder={t('orders.filters.searchPlaceholder')}
                value={localSearch}
                inputMode="search"
                onChange={(e) => setLocalSearch(e.currentTarget.value)}
                className="bg-card! backdrop-blur-xs"
                startIcon={
                  <Search
                    className={cn(
                      'h-4 w-4 text-muted-foreground transition-colors',
                      (isPending || parentIsPending) && 'text-primary animate-pulse',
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
                      className="h-8 w-8 p-0 hover:bg-transparent"
                      aria-label={t('orders.filters.searchClearAria')}
                    >
                      <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                    </Button>
                  ) : undefined
                }
              />
            </div>

            <ListLayoutToggle
              layout={layout}
              onLayoutChange={onLayoutChange}
              switchToGridLabel={t('orders.filters.switchToGrid')}
              switchToRowLabel={t('orders.filters.switchToRow')}
            />

            {/* Mobile: Filters Drawer button */}
            <div className="md:hidden">
              <Drawer open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
                <DrawerTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="relative h-9 gap-2 px-3"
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
                </DrawerTrigger>

                <DrawerContent className="pb-4">
                  <DrawerHeader>
                    <div className="flex items-center justify-between gap-3">
                      <DrawerTitle>{t('orders.filters.filterTitle')}</DrawerTitle>
                      <DrawerClose asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={t('orders.filters.filterCloseAria')}>
                          <X className="h-4 w-4" />
                        </Button>
                      </DrawerClose>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {hasActiveFilters
                        ? activeFiltersCount === 1
                          ? t('orders.filters.activeFilter', { count: activeFiltersCount })
                          : t('orders.filters.activeFilters', { count: activeFiltersCount })
                        : t('orders.filters.filterNone')}
                    </div>
                  </DrawerHeader>

                  <div className="flex flex-col gap-3 px-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                        {t('orders.filters.statusLabel')}
                      </div>
                      <OrderLifecycleStatusSelect
                        value={optimisticStatus}
                        onChange={handleStatusChange}
                        className="h-9 text-[11px] w-full"
                      />
                    </div>
                  </div>

                  <DrawerFooter className="px-4">
                    <Button
                      variant="outline"
                      onClick={handleClearFilters}
                      disabled={!hasActiveFilters || isPending || parentIsPending}
                    >
                      {t('orders.filters.filterClear')}
                    </Button>
                    <DrawerClose asChild>
                      <Button disabled={isPending || parentIsPending}>
                        {t('orders.filters.filterApply')}
                      </Button>
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </Drawer>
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

            <div className="flex items-center gap-2 px-1">
              {hasActiveFilters && !(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                  <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                    {t('orders.filters.filtered')}
                  </span>
                </div>
              )}

              {!hasActiveFilters && !(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/20 border border-muted/30 h-6">
                  <span className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter">
                    {t('orders.filters.total')}
                  </span>
                </div>
              )}

              {(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                  <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                  <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                    {t('orders.filters.loading')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right side: Status dropdown (desktop only) */}
        <div className="hidden md:flex items-center gap-2">
          <OrderLifecycleStatusSelect
            value={optimisticStatus}
            onChange={handleStatusChange}
            className="h-9 text-[11px] w-44"
          />
        </div>
      </div>
    </div>
  );
}
