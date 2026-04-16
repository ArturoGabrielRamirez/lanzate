"use client";

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ClockIcon, Filter, Search, X } from 'lucide-react';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { ActivityLogCardDefault, ActivityLogCardRow } from '@/features/activity-log/components/activity-log-entry-card';
import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import type { ActivityLogContainerProps, ActivityLogEntry } from '@/features/activity-log/types';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form';
import { ListLayoutToggle } from '@/features/global/components/list-layout-toggle/list-layout-toggle';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { useListLayout } from '@/features/global/hooks/use-list-layout';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

const ALL_ENTITY_TYPES_VALUE = '__all__';

const ENTITY_TYPE_OPTIONS = [
  { label: 'All types', value: ALL_ENTITY_TYPES_VALUE },
  ...Object.values(ENTITY_TYPES).map((type) => ({
    label: type.charAt(0) + type.slice(1).toLowerCase(),
    value: type,
  })),
];

/**
 * ActivityLogContainer Component
 *
 * Client component that owns filter UI, grid table layout, and pagination
 * for the activity log viewer. Follows the same pattern as OrderListContainer:
 * nuqs URL state, ListPagination, BaseSurface column headers, Framer Motion stagger.
 */
export function ActivityLogContainer({
  initialEntries,
  initialTotal,
  storeId: _storeId,
  subdomain,
}: ActivityLogContainerProps) {
  const [isPending, startTransition] = useTransition();
  const { layout, setLayout } = useListLayout();

  const [searchParams, setSearchParams] = useQueryStates(
    {
      search: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.SEARCH),
      entityType: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.ENTITY_TYPE),
      dateFrom: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_FROM),
      dateTo: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_TO),
      page: parseAsInteger.withDefault(ACTIVITY_LOG_DEFAULTS.PAGE),
      pageSize: parseAsInteger.withDefault(ACTIVITY_LOG_DEFAULTS.PAGE_SIZE),
    },
    { shallow: false },
  );

  // Local search state for debounce (same pattern as OrderFilters)
  const [localSearch, setLocalSearch] = useState(searchParams.search);
  const [optimisticEntityType, setOptimisticEntityType] = useOptimistic(searchParams.entityType);

  useEffect(() => {
    setLocalSearch(searchParams.search);
  }, [searchParams.search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchParams.search) {
        startTransition(() => {
          setSearchParams({ search: localSearch, page: 1 });
        });
      }
    }, DEBOUNCE_SEARCH);

    return () => clearTimeout(timer);
  }, [localSearch, searchParams.search, setSearchParams]);

  const handleEntityTypeChange = (value: string) => {
    const next = value === ALL_ENTITY_TYPES_VALUE ? '' : value;
    startTransition(() => {
      setOptimisticEntityType(next);
      setSearchParams({ entityType: next, page: 1 });
    });
  };

  const handleDateFromChange = (value: string) => {
    startTransition(() => {
      setSearchParams({ dateFrom: value, page: 1 });
    });
  };

  const handleDateToChange = (value: string) => {
    startTransition(() => {
      setSearchParams({ dateTo: value, page: 1 });
    });
  };

  const handleClearFilters = () => {
    setLocalSearch('');
    startTransition(() => {
      setOptimisticEntityType('');
      setSearchParams({
        search: '',
        entityType: '',
        dateFrom: '',
        dateTo: '',
        page: 1,
      });
    });
  };

  const handlePageChange = (newPage: number) => {
    const totalPages = Math.ceil(initialTotal / searchParams.pageSize);
    if (newPage < 1 || newPage > totalPages) return;
    startTransition(() => {
      setSearchParams({ page: newPage });
    });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => {
      setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
    });
  };

  const activeFiltersCount = [
    localSearch !== '',
    searchParams.entityType !== '',
    searchParams.dateFrom !== '',
    searchParams.dateTo !== '',
  ].filter(Boolean).length;

  const hasActiveFilters = activeFiltersCount > 0;

  // Cast to ActivityLogEntry[] — initial data comes typed from the fetcher
  const entries = initialEntries as ActivityLogEntry[];

  return (
    <div className="flex w-full flex-col gap-4 grow">
      {/* Filter bar */}
      <div className="flex flex-col gap-4">
        <div className="flex gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Search + active filter feedback */}
          <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
            <div className="flex w-full items-center gap-2">
              <div className="flex-1 md:flex-none md:w-55">
                <InputField
                  label="Search activity"
                  ariaLabel="Search activity"
                  hideLabel
                  placeholder="Search activity..."
                  value={localSearch}
                  inputMode="search"
                  onChange={(e) => setLocalSearch(e.currentTarget.value)}
                  className="bg-card! backdrop-blur-xs"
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
                        className="h-8 w-8 p-0 hover:bg-transparent"
                        aria-label="Clear search"
                      >
                        <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                      </Button>
                    ) : undefined
                  }
                />
              </div>
              <ListLayoutToggle
                layout={layout}
                onLayoutChange={setLayout}
                switchToGridLabel="Switch to card view"
                switchToRowLabel="Switch to list view"
              />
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
                      ? `${activeFiltersCount} filter`
                      : `${activeFiltersCount} filters`}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleClearFilters}
                    className="h-auto px-1 py-0.5 ml-1 hover:bg-primary/20 rounded text-xs"
                    aria-label="Clear all filters"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Clear
                  </Button>
                </Badge>
              )}

              <div className="flex items-center gap-2 px-1">
                {hasActiveFilters && !isPending && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                      Filtered
                    </span>
                  </div>
                )}

                {!hasActiveFilters && !isPending && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/20 border border-muted/30 h-6">
                    <span className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter">
                      Total
                    </span>
                  </div>
                )}

                {isPending && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                    <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                      Loading
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: EntityType + date selectors (desktop) */}
          <div className="hidden md:flex items-center gap-2">
            <Select
              value={optimisticEntityType === '' ? ALL_ENTITY_TYPES_VALUE : optimisticEntityType}
              onValueChange={handleEntityTypeChange}
              disabled={isPending}
            >
              <SelectTrigger className="h-9 text-[11px] w-36 border-primary text-primary">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                {ENTITY_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <input
              type="date"
              value={searchParams.dateFrom}
              onChange={(e) => handleDateFromChange(e.target.value)}
              disabled={isPending}
              aria-label="Date from"
              className="h-9 rounded-md border border-primary bg-card px-3 text-[11px] text-primary disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ring"
            />

            <input
              type="date"
              value={searchParams.dateTo}
              onChange={(e) => handleDateToChange(e.target.value)}
              disabled={isPending}
              aria-label="Date to"
              className="h-9 rounded-md border border-primary bg-card px-3 text-[11px] text-primary disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex flex-1 flex-col gap-4">
        <div
          className={cn(
            'flex w-full flex-col gap-1.5 transition-opacity duration-200',
            isPending && 'opacity-60 pointer-events-none',
          )}
        >
          {entries.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-24">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
                <ClockIcon className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="mb-2 text-xl font-semibold tracking-tight">No activity found</h3>
              <p className="max-w-[400px] text-center text-sm text-muted-foreground leading-relaxed">
                {hasActiveFilters
                  ? 'No entries match your current filters.'
                  : 'Activity for this store will appear here.'}
              </p>
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className={cn(
                layout === 'row'
                  ? 'flex flex-col gap-2'
                  : 'grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3',
              )}
            >
              {/* Desktop column header */}
              {layout === 'row' && (
                <BaseSurface
                  grainy
                  rounded="md"
                  variant="muted"
                  padding="sm"
                  className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr_60px] items-center"
                >
                  <Typography variant="muted">User / Action</Typography>
                  <Typography variant="muted" className="border-l border-border text-center">Type</Typography>
                  <Typography variant="muted" className="border-l border-border text-center">Entity</Typography>
                  <Typography variant="muted" className="border-l border-border">Details</Typography>
                  <Typography variant="muted" className="border-l border-border text-center">Date</Typography>
                  <span className="border-l border-border" />
                </BaseSurface>
              )}

              <AnimatePresence mode="popLayout" initial={false}>
                {entries.map((entry) => (
                  <motion.div
                    key={entry.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                  >
                    {layout === 'row' ? (
                      <ActivityLogCardRow entry={entry} subdomain={subdomain} />
                    ) : (
                      <ActivityLogCardDefault entry={entry} subdomain={subdomain} />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      <ListPagination
        currentPage={searchParams.page}
        pageSize={searchParams.pageSize}
        totalItems={initialTotal}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  );
}
