"use client";

import { parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';

import type { AnalyticsFiltersProps } from '@/features/analytics/types';
import { Button } from '@/features/global/components/button/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

const PERIOD_PRESETS = ['7d', '30d', '90d', '1y', 'all', 'custom'] as const;
type PeriodPreset = (typeof PERIOD_PRESETS)[number];

const ALL_BRANCHES_VALUE = '__all__';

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

  // "Last updated X ago" indicator
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isPending) setLastUpdated(new Date());
  }, [isPending]);

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const relativeTime = useMemo(() => {
    const diffS = Math.floor((Date.now() - lastUpdated.getTime()) / 1000);
    if (diffS < 60) return `Hace ${diffS}s`;
    const diffM = Math.floor(diffS / 60);
    if (diffM < 60) return `Hace ${diffM}m`;
    return `Hace ${Math.floor(diffM / 60)}h`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastUpdated, tick]);

  const handlePeriodChange = (preset: PeriodPreset) => {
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
      void setParams({ branchId: value === ALL_BRANCHES_VALUE ? '' : value });
    });
  };

  const branchSelectValue = params.branchId === '' ? ALL_BRANCHES_VALUE : params.branchId;

  const periodLabel = (preset: string): string => {
    const key = preset as PeriodPreset;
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
      {/* Period preset buttons — scrollable on mobile */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-1 min-w-0">
        {PERIOD_PRESETS.map((preset) => (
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
      </div>

      {/* Custom date range — inline between period buttons and branch select */}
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
            <SelectItem value={ALL_BRANCHES_VALUE}>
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

      {/* Status pill: "CARGANDO" while pending, "Hace Xs" once settled */}
      <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 h-6 shrink-0 transition-colors duration-300">
        {isPending ? (
          <>
            <div className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />
            <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
              Cargando
            </span>
          </>
        ) : (
          <>
            <div className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            <span className="text-[9px] font-medium text-muted-foreground tracking-tighter whitespace-nowrap">
              {relativeTime}
            </span>
          </>
        )}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
