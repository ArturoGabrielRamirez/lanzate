'use client';

import { AlertTriangle, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BalanceLine } from '@/features/cash-registers/components/balance/balance-line';
import { useBalanceLabels } from '@/features/cash-registers/hooks/use-balance-labels';
import type { BalanceResultViewProps } from '@/features/cash-registers/types/cash-registers.types';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Balance Result View (stage 17, spec §4.14 "Resultado", P4 (a))
 *
 * The discriminated result: one line per concept (sales without taxes,
 * refunds, and with costs and expenses also the cost of goods sold and one
 * line per category that subtracts, "de caja" and "fuera de caja" apart), with
 * the total at the foot. Below, "Información (no resta)": supplier payments
 * and withdrawals, each with why it doesn't subtract.
 *
 * Notes: "incluye costos estimados" when a sold product had no cost; the fixed
 * one about Mercado Pago fees (S9); which orders the sales are; and, with a
 * register or cashier filter, that the result ignores them.
 */
export function BalanceResultView({ result, hasCashScope }: BalanceResultViewProps) {
  const t = useTranslations('store.analytics.balance.result');
  const labels = useBalanceLabels();

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <IndustrialCard tag={t('title')} rev={formatSignedCash(result.total)} contentClassName="p-3">
        <dl className="divide-y divide-border/40">
          {result.lines.map((line) => (
            <BalanceLine
              key={line.kind === 'EXPENSE' ? `${line.kind}|${line.category}|${line.source}` : line.kind}
              label={labels.resultLineName(line)}
              value={formatSignedCash(line.amount)}
            />
          ))}
          <BalanceLine label={t('total')} value={formatSignedCash(result.total)} strong />
        </dl>

        <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted-foreground">
          {result.hasEstimatedCosts && (
            <p className="flex items-start gap-1.5 text-yellow-700 dark:text-yellow-400">
              <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              {t('estimatedCosts')}
            </p>
          )}
          {hasCashScope && (
            <Text size="inherit" tone="inherit" className="flex items-start gap-1.5">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              {t('scopeIgnored')}
            </Text>
          )}
          <Text size="inherit" tone="inherit" className="flex items-start gap-1.5">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {t('basis')}
          </Text>
          <Text size="inherit" tone="inherit" className="flex items-start gap-1.5">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {t('mpFees')}
          </Text>
        </div>
      </IndustrialCard>

      <IndustrialCard tag={t('info.title')} contentClassName="p-3">
        {result.info.length === 0 ? (
          <Text size="xs" className="py-1.5">{t('info.empty')}</Text>
        ) : (
          <dl className="divide-y divide-border/40">
            {result.info.map((line) => (
              <BalanceLine
                key={`${line.category}|${line.source}`}
                label={labels.infoLineName(line)}
                note={labels.infoNote(line)}
                value={formatCurrency(line.amount)}
              />
            ))}
          </dl>
        )}
      </IndustrialCard>
    </div>
  );
}
