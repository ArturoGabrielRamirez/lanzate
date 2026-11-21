"use client";

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { ANALYTICS_PERIOD_PRESETS } from '@/features/analytics/constants/analytics-chart.constants';
import type { AnalyticsFiltersProps, AnalyticsPeriodPreset } from '@/features/analytics/types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { Button } from '@/features/global/components/button/button';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { InputField } from '@/features/global/components/form';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { cn } from '@/features/shadcn/utils/cn';

/** Period the dashboard opens with when the URL has none. */
const DEFAULT_PERIOD = '30d';

/** `YYYY-MM-DD` of a date input as `DD/MM/YYYY`, without going through a Date (no time zone shift). */
function formatDay(day: string): string {
  const [year, month, date] = day.split('-');
  return year && month && date ? `${date}/${month}/${year}` : day;
}

/**
 * Analytics Filters
 *
 * Client component that owns all URL state (via nuqs) for the analytics dashboard.
 * Updates trigger a server re-fetch (shallow: false) so the page re-renders with new data.
 *
 * The period (with its custom dates) and the branch live in the Filters dialog, with
 * the active period written next to its button (the dialog hides it) and
 * ActiveFiltersBadge counting the ones that differ from the default; "Actualizar" and
 * the page's actions (`action`: balance, export) stay on the row.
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
      period: parseAsString.withDefault(DEFAULT_PERIOD),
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

  const handlePeriodChange = (value: string) => {
    const preset = ANALYTICS_PERIOD_PRESETS.find((option) => option === value) as AnalyticsPeriodPreset | undefined;
    if (!preset) return;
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
      void setParams({ branchId: value });
    });
  };

  const activeFiltersCount = [params.period !== DEFAULT_PERIOD, params.branchId !== ''].filter(Boolean).length;

  const handleClearFilters = () => {
    startTransition(() => {
      void setParams({ period: DEFAULT_PERIOD, dateFrom: '', dateTo: '', branchId: '' });
    });
  };

  const periodLabel = (preset: string): string => {
    const key = preset as AnalyticsPeriodPreset;
    // Use the translation if available; fall back to the preset key
    try {
      return t(`period.${key}`);
    } catch {
      return preset;
    }
  };

  // Custom range: its days ("desde 01/11/2026" while only one is set); "Personalizado" with none
  const activePeriodLabel =
    params.period === 'custom' && (params.dateFrom || params.dateTo)
      ? params.dateFrom && params.dateTo
        ? `${formatDay(params.dateFrom)} – ${formatDay(params.dateTo)}`
        : params.dateFrom
          ? t('period.since', { date: formatDay(params.dateFrom) })
          : t('period.until', { date: formatDay(params.dateTo) })
      : periodLabel(params.period);

  return (
    <div className="flex items-center gap-2">
      <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending}>
        <FiltersDialogField label={t('filters.period')}>
          <OptionSelect
            value={params.period}
            onChange={handlePeriodChange}
            options={ANALYTICS_PERIOD_PRESETS.map((preset) => ({ value: preset, label: periodLabel(preset) }))}
          />
        </FiltersDialogField>
        {params.period === 'custom' && (
          <>
            <FiltersDialogField label={t('period.dateFrom')}>
              <InputField
                label={t('period.dateFrom')}
                placeholder=""
                hideLabel
                type="date"
                value={params.dateFrom}
                max={params.dateTo || undefined}
                onChange={(e) => handleDateFromChange(e.currentTarget.value)}
                disabled={isPending}
              />
            </FiltersDialogField>
            <FiltersDialogField label={t('period.dateTo')}>
              <InputField
                label={t('period.dateTo')}
                placeholder=""
                hideLabel
                type="date"
                value={params.dateTo}
                min={params.dateFrom || undefined}
                onChange={(e) => handleDateToChange(e.currentTarget.value)}
                disabled={isPending}
              />
            </FiltersDialogField>
          </>
        )}
        {branches.length > 0 && (
          <FiltersDialogField label={t('filters.branch')}>
            <OptionSelect
              value={params.branchId}
              onChange={handleBranchChange}
              disabled={isPending}
              options={[
                { value: '', label: t('filters.allBranches') },
                ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
              ]}
            />
          </FiltersDialogField>
        )}
      </FiltersDialog>
      <span data-testid="analytics-active-period" className="min-w-0 truncate font-mono text-xs text-muted-foreground">
        {activePeriodLabel}
      </span>
      <ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />

      {/* Refresh button — outline variant matches Export Excel for visual consistency */}
      <Button
        type="button"
        variant="outline"
        size="field"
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
