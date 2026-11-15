'use client';

import { ArrowLeft, Scale } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BalanceCsvExportButton } from '@/features/cash-registers/components/balance/balance-csv-export-button';
import { BalanceFiltersBar } from '@/features/cash-registers/components/balance/balance-filters-bar';
import { BalanceFlowView } from '@/features/cash-registers/components/balance/balance-flow-view';
import { BalanceResultView } from '@/features/cash-registers/components/balance/balance-result-view';
import { BALANCE_MAX_RANGE_DAYS } from '@/features/cash-registers/constants/cash-registers.constants';
import type { BalancePageContentProps, BalanceView } from '@/features/cash-registers/types/cash-registers.types';
import { formatBalanceDay } from '@/features/cash-registers/utils/format-balance-day';
import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { SelectableChip } from '@/features/global/components/selectable-chip/selectable-chip';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { Link } from '@/i18n/navigation';

/**
 * Balance Page Content (stage 17, spec §4.14, §6.3)
 *
 * The balance screen: title with the way back to Analíticas, the filters, the
 * chips ("Flujo de caja" / "Resultado"; in the result, "con costos y gastos"
 * or "sin") and "Exportar CSV". The server already built both result
 * variants, so the chips switch without asking again. With nothing in the
 * period, an `EmptyState`. A period cut to `BALANCE_MAX_RANGE_DAYS` says so
 * under the period.
 */
export function BalancePageContent({ report, subdomain, branches, registers, cashiers }: BalancePageContentProps) {
  const t = useTranslations('store.analytics.balance');
  const [view, setView] = useState<BalanceView>('flow');
  const [withCosts, setWithCosts] = useState(true);

  const result = withCosts ? report.resultWithCosts : report.resultWithoutCosts;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Typography as="h1" variant="h4" weight="bold" className="flex items-center gap-2">
            <Scale className="size-4 shrink-0" aria-hidden="true" />
            {t('pageTitle')}
          </Typography>
          <p className="text-xs text-muted-foreground">
            {t('period', { from: formatBalanceDay(report.filters.from), to: formatBalanceDay(report.filters.to) })}
          </p>
          {report.filters.rangeCapped && (
            <p className="text-xs text-yellow-700 dark:text-yellow-400">
              {t('rangeCapped', { days: BALANCE_MAX_RANGE_DAYS, from: formatBalanceDay(report.filters.from) })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/stores/${subdomain}/analytics`}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {t('backToAnalytics')}
            </Link>
          </Button>
          <BalanceCsvExportButton
            report={report}
            result={result}
            subdomain={subdomain}
            branches={branches}
            registers={registers}
            cashiers={cashiers}
          />
        </div>
      </div>

      <BalanceFiltersBar filters={report.filters} branches={branches} registers={registers} cashiers={cashiers} />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('views.aria')}>
        <SelectableChip selected={view === 'flow'} onClick={() => setView('flow')}>
          {t('views.flow')}
        </SelectableChip>
        <SelectableChip selected={view === 'result'} onClick={() => setView('result')}>
          {t('views.result')}
        </SelectableChip>
        {view === 'result' && (
          <>
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
            <SelectableChip selected={withCosts} onClick={() => setWithCosts(true)}>
              {t('costs.with')}
            </SelectableChip>
            <SelectableChip selected={!withCosts} onClick={() => setWithCosts(false)}>
              {t('costs.without')}
            </SelectableChip>
          </>
        )}
      </div>

      {report.isEmpty ? (
        <EmptyState icon={<Scale className="h-4 w-4" />} title={t('empty')} />
      ) : view === 'flow' ? (
        <BalanceFlowView flow={report.flow} hasCashScope={report.hasCashScope} />
      ) : (
        <BalanceResultView result={result} hasCashScope={report.hasCashScope} />
      )}
    </div>
  );
}
