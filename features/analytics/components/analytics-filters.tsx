"use client";

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import {
  ANALYTICS_ALL_BRANCHES_VALUE,
  ANALYTICS_PERIOD_PRESETS,
} from '@/features/analytics/constants/analytics-chart.constants';
import type { AnalyticsFiltersProps, AnalyticsPeriodPreset } from '@/features/analytics/types';
import { Button } from '@/features/global/components/button/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Analytics Filters
 *
 * Client component that owns all URL state (via nuqs) for the analytics dashboard.
 * Updates trigger a server re-fetch (shallow: false) so the page re-renders with new data.
 *
 * Props:
 * - branches: list of branches to populate the branch dropdown
 */
export function AnalyticsFilters({ branches, action }: AnalyticsFiltersProps) {
  const t = useTranslations('store.analytics');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      period: parseAsString.withDefault('30d'),
      dateFrom: parseAsString.withDefault(''),
      dateTo: parseAsString.withDefault(''),
      branchId: parseAsString.withDefault(''),
    },
    { shallow: false },
  );

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const handlePeriodChange = (preset: AnalyticsPeriodPreset) => {
    startTransition(() => {
      if (preset !== 'custom') {
        // Clear custom date range when switching to a preset
        void setParams({ period: preset, dateFrom: '', dateTo: '' });
      } else {
        void setParams({ period: preset });
      }
    });
  };

  const handleDateFromChange = (value: string) => {
    startTransition(() => {
      void setParams({ dateFrom: value });
    });
  };

  const handleDateToChange = (value: string) => {
    startTransition(() => {
      void setParams({ dateTo: value });
    });
  };

  const handleBranchChange = (value: string) => {
    startTransition(() => {
      void setParams({ branchId: value === ANALYTICS_ALL_BRANCHES_VALUE ? '' : value });
    });
  };

  const branchSelectValue = params.branchId === '' ? ANALYTICS_ALL_BRANCHES_VALUE : params.branchId;

  const periodLabel = (preset: string): string => {
    const key = preset as AnalyticsPeriodPreset;
    // Use the translation if available; fall back to the preset key
    try {
      return t(`period.${key}`);
    } catch {
      return preset;
    }
  };

  const dateInputClass =
    'h-8 w-32 rounded-md border border-input bg-background px-2 text-[11px] shrink-0 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <div className="flex items-center gap-2">
      {/* Period preset buttons + custom date pickers — all scrollable together */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-1 min-w-0">
        {ANALYTICS_PERIOD_PRESETS.map((preset) => (
          <Button
            key={preset}
            type="button"
            variant={params.period === preset ? 'default' : 'outline'}
            size="sm"
            onClick={() => handlePeriodChange(preset)}
            disabled={isPending}
            className={cn(
              'shrink-0 h-8 text-xs',
              params.period === preset && 'pointer-events-none',
            )}
            aria-pressed={params.period === preset}
          >
            {periodLabel(preset)}
          </Button>
        ))}

        {/* Date pickers immediately after the chips — no layout shift, no extra row */}
        {params.period === 'custom' && (
          <>
            <input
              type="date"
              value={params.dateFrom}
              onChange={(e) => handleDateFromChange(e.target.value)}
              disabled={isPending}
              aria-label={t('period.dateFrom')}
              className={dateInputClass}
            />
            <span className="text-xs text-muted-foreground shrink-0">—</span>
            <input
              type="date"
              value={params.dateTo}
              onChange={(e) => handleDateToChange(e.target.value)}
              disabled={isPending}
              aria-label={t('period.dateTo')}
              className={dateInputClass}
            />
          </>
        )}
      </div>

      {/* Branch filter */}
      {branches.length > 0 && (
        <Select
          value={branchSelectValue}
          onValueChange={handleBranchChange}
          disabled={isPending}
        >
          <SelectTrigger className="h-8 text-[11px] w-36 shrink-0">
            <SelectValue placeholder={t('filters.allBranches')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANALYTICS_ALL_BRANCHES_VALUE}>
              {t('filters.allBranches')}
            </SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>
                {branch.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Refresh button — outline variant matches Export Excel for visual consistency */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleRefresh}
        disabled={isPending}
        aria-label={t('filters.refreshAria')}
        className="shrink-0 gap-1.5"
      >
        <RefreshCw className={cn('size-3.5', isPending && 'animate-spin')} />
        {t('filters.refresh')}
      </Button>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
