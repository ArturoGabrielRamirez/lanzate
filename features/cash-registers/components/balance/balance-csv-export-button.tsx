'use client';

import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useBalanceLabels } from '@/features/cash-registers/hooks/use-balance-labels';
import type { BalanceCsvExportButtonProps } from '@/features/cash-registers/types/cash-registers.types';
import { buildBalanceCsv } from '@/features/cash-registers/utils/build-balance-csv';
import { formatBalanceDay } from '@/features/cash-registers/utils/format-balance-day';
import { Button } from '@/features/global/components/button/button';
import { downloadCsvFile } from '@/features/product-import/utils/download-csv-file';

/**
 * Balance CSV Export Button (stage 17, spec §4.14)
 *
 * Builds the CSV in the browser from the balance already on screen, without
 * asking the server again (same idea as the Analíticas export), with the
 * result variant being shown, and downloads it (`downloadCsvFile`). The
 * active filters go in by name, taken from the filter bar's options (an id
 * that isn't among them, typed by hand in the URL, goes as is).
 */
export function BalanceCsvExportButton({ report, result, subdomain, branches, registers, cashiers }: BalanceCsvExportButtonProps) {
  const t = useTranslations('store.analytics.balance');
  const tFilters = useTranslations('store.analytics.balance.filters');
  const labels = useBalanceLabels();

  /** One CSV line per active filter, with the name the filter bar shows. */
  function filterLines(): { label: string; name: string }[] {
    const { branchId, registerId, cashierUserId } = report.filters;
    const lines: { label: string; name: string }[] = [];
    if (branchId) {
      lines.push({ label: t('csv.branch'), name: branches.find((branch) => branch.id === branchId)?.name ?? branchId });
    }
    if (registerId) {
      const register = registers.find((option) => option.id === registerId);
      const name = !register ? registerId : register.archived ? tFilters('archivedRegister', { name: register.name }) : register.name;
      lines.push({ label: t('csv.register'), name });
    }
    if (cashierUserId) {
      const cashier = cashiers.find((option) => option.userId === cashierUserId);
      lines.push({ label: t('csv.cashier'), name: cashier ? labels.cashierName(cashier.name) : cashierUserId });
    }
    return lines;
  }

  function handleExport() {
    const { from, to } = report.filters;
    const csv = buildBalanceCsv(report, result, {
      ...labels,
      title: t('pageTitle'),
      period: t('period', { from: formatBalanceDay(from), to: formatBalanceDay(to) }),
      filters: filterLines(),
      notes: {
        estimatedCosts: t('result.estimatedCosts'),
        scopeIgnored: t('result.scopeIgnored'),
        basis: t('result.basis'),
        mpFees: t('result.mpFees'),
      },
      sections: {
        collected: t('collected.title'),
        collectedByDay: t('collected.byDayTitle'),
        refunds: t('refunds.title'),
        movements: t('movements.title'),
        differences: t('differences.title'),
        storeExpenses: t('storeExpenses.title'),
        result: result.withCosts ? t('result.titleWithCosts') : t('result.titleWithoutCosts'),
        info: t('result.info.title'),
      },
      columns: {
        group: t('csv.group'),
        method: t('csv.method'),
        amount: t('csv.amount'),
        count: t('csv.count'),
        day: t('csv.day'),
        total: t('csv.total'),
        medium: t('csv.medium'),
        type: t('csv.type'),
        category: t('csv.category'),
        branch: t('csv.branch'),
        register: t('csv.register'),
        cashier: t('csv.cashier'),
        shifts: t('csv.shifts'),
        closingDifference: t('differences.columns.closingDifference'),
        adjustments: t('differences.columns.adjustments'),
        explainedDifference: t('differences.columns.explainedDifference'),
        corrections: t('csv.corrections'),
        concept: t('csv.concept'),
        note: t('csv.note'),
      },
      total: t('csv.total'),
    });
    downloadCsvFile(t('export.fileName', { subdomain, from, to }), csv);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="field"
      onClick={handleExport}
      startIcon={<Download className="size-3.5" aria-hidden="true" />}
      hideTextOnMobile
      aria-label={t('export.button')}
    >
      {t('export.button')}
    </Button>
  );
}
