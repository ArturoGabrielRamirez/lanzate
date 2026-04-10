"use client";

import { RefreshCw } from 'lucide-react';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useState, useTransition } from 'react';

import { getActivityLogsAction } from '@/features/activity-log/actions';
import { ActivityLogEntryCard } from '@/features/activity-log/components/activity-log-entry-card';
import {
  ACTIVITY_LOG_DEFAULTS,
  ACTIVITY_LOG_LIMIT_OPTIONS,
} from '@/features/activity-log/constants';
import type { ActivityLogContainerProps, ActivityLogEntry } from '@/features/activity-log/types';
import { Button } from '@/features/global/components/button/button';
import { FilterButtons } from '@/features/global/components/filter-buttons/filter-buttons';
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

/** Options for the entityType FilterButtons, including an "All" option. */
const ENTITY_TYPE_OPTIONS = [
  { label: 'All', value: '' },
  ...Object.values(ENTITY_TYPES).map((type) => ({
    label: type.charAt(0) + type.slice(1).toLowerCase(),
    value: type,
  })),
];

/**
 * ActivityLogContainer Component
 *
 * Client component that owns the filter UI, load-more pagination, and
 * manual refresh logic for the activity log viewer. Communicates filter
 * state via URL (nuqs) and appends results to local state on "Load More".
 */
export function ActivityLogContainer({
  initialEntries,
  initialNextCursor,
  storeId,
}: ActivityLogContainerProps) {
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      entityType: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.ENTITY_TYPE),
      dateFrom: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_FROM),
      dateTo: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_TO),
      limit: parseAsInteger.withDefault(ACTIVITY_LOG_DEFAULTS.LIMIT),
    },
    { shallow: true },
  );

  const [entries, setEntries] = useState<ActivityLogEntry[]>(initialEntries);
  const [cursor, setCursor] = useState<string | null>(initialNextCursor);

  const { entityType, dateFrom, dateTo, limit } = params;

  const hasActiveFilters = entityType !== '' || dateFrom !== '' || dateTo !== '';

  /** Re-fetches from the beginning, replacing the current list. */
  function refetch(overrides?: { entityType?: string; dateFrom?: string; dateTo?: string; limit?: number }) {
    const effectiveEntityType = overrides?.entityType ?? entityType;
    const effectiveDateFrom = overrides?.dateFrom ?? dateFrom;
    const effectiveDateTo = overrides?.dateTo ?? dateTo;
    const effectiveLimit = overrides?.limit ?? limit;

    startTransition(async () => {
      const result = await getActivityLogsAction({
        storeId,
        entityType: effectiveEntityType || undefined,
        dateFrom: effectiveDateFrom || undefined,
        dateTo: effectiveDateTo || undefined,
        limit: effectiveLimit,
      });

      if (!result.hasError && result.payload) {
        setEntries(result.payload.entries);
        setCursor(result.payload.nextCursor);
      }
    });
  }

  const handleEntityTypeChange = (value: string | string[]) => {
    const next = typeof value === 'string' ? value : '';
    setEntries([]);
    setCursor(null);
    setParams({ entityType: next });
    refetch({ entityType: next });
  };

  const handleDateFromChange = (value: string) => {
    setEntries([]);
    setCursor(null);
    setParams({ dateFrom: value });
    refetch({ dateFrom: value });
  };

  const handleDateToChange = (value: string) => {
    setEntries([]);
    setCursor(null);
    setParams({ dateTo: value });
    refetch({ dateTo: value });
  };

  const handleClearFilters = () => {
    setEntries([]);
    setCursor(null);
    setParams({ entityType: '', dateFrom: '', dateTo: '' });
    refetch({ entityType: '', dateFrom: '', dateTo: '' });
  };

  const handleRefresh = () => {
    setEntries([]);
    setCursor(null);
    refetch();
  };

  const handleLimitChange = (value: string) => {
    const next = parseInt(value, 10);
    setEntries([]);
    setCursor(null);
    setParams({ limit: next });
    refetch({ limit: next });
  };

  const handleLoadMore = () => {
    if (!cursor) return;

    startTransition(async () => {
      const result = await getActivityLogsAction({
        storeId,
        entityType: entityType || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        limit,
        cursor,
      });

      if (!result.hasError && result.payload) {
        setEntries((prev) => [...prev, ...result.payload!.entries]);
        setCursor(result.payload.nextCursor);
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <FilterButtons
          options={ENTITY_TYPE_OPTIONS}
          paramName="entityType"
          value={entityType}
          mode="single"
          onChange={handleEntityTypeChange}
        />

        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => handleDateFromChange(e.target.value)}
          className="w-40"
          aria-label="Date from"
        />

        <Input
          type="date"
          value={dateTo}
          onChange={(e) => handleDateToChange(e.target.value)}
          className="w-40"
          aria-label="Date to"
        />

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearFilters}
            disabled={isPending}
          >
            Clear filters
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isPending}
          aria-label="Refresh activity log"
          className="ml-auto"
        >
          <RefreshCw
            className={cn('h-4 w-4', isPending && 'animate-spin opacity-60')}
          />
        </Button>
      </div>

      {/* Entries list */}
      <div
        className={cn(
          'flex flex-col gap-2 transition-opacity duration-200',
          isPending && 'pointer-events-none opacity-60',
        )}
      >
        {entries.length === 0 && !isPending ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
            <p className="text-sm text-muted-foreground">No activity entries found.</p>
          </div>
        ) : (
          entries.map((entry) => (
            <ActivityLogEntryCard key={entry.id} entry={entry} />
          ))
        )}
      </div>

      {/* Load More section */}
      <div className="flex items-center gap-3 pt-2">
        <Select
          value={String(limit)}
          onValueChange={handleLimitChange}
        >
          <SelectTrigger className="w-24" size="sm" aria-label="Items per load">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACTIVITY_LOG_LIMIT_OPTIONS.map((opt) => (
              <SelectItem key={opt} value={String(opt)}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {cursor !== null ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleLoadMore}
            disabled={isPending}
          >
            Load More
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">No more entries</p>
        )}
      </div>
    </div>
  );
}
