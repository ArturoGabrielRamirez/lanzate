'use client';

import { useTranslations } from 'next-intl';

import { BalanceDifferencesTable } from '@/features/cash-registers/components/balance/balance-differences-table';
import { BalanceLine } from '@/features/cash-registers/components/balance/balance-line';
import { BALANCE_DAY_FIELD, BALANCE_PAYMENT_GROUPS } from '@/features/cash-registers/constants/cash-registers.constants';
import { useBalanceLabels } from '@/features/cash-registers/hooks/use-balance-labels';
import type { BalanceFlowViewProps } from '@/features/cash-registers/types/cash-registers.types';
import { formatBalanceDay } from '@/features/cash-registers/utils/format-balance-day';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/** A block's "nothing in this period" line. */
function EmptyLine({ children }: { children: React.ReactNode }) {
  return <Text size="xs" className="py-1.5">{children}</Text>;
}

/**
 * Balance Flow View (stage 17, spec §4.14 "Flujo de caja")
 *
 * The money that came in and went out in the period:
 * - collected per group ("en cajas", "sin caja", "cobros online") and method,
 *   with each group's subtotal and the total, and collected per Argentine day;
 * - refunds per medium;
 * - movements per category, incomes first; "Retirar efectivo" and "Aportar
 *   efectivo" on a free register on their own lines, and the contributions
 *   ("Aporte del dueño") here, never in the result;
 * - differences per closing day, branch, register and cashier;
 * - off-drawer expenses per category (left out with a register or cashier
 *   filter: they belong to neither).
 *
 * The grouped blocks (per method, movements) are one `<dl>` per group inside
 * a plain container: a `dl` only takes `div > dt/dd` one level deep.
 */
export function BalanceFlowView({ flow, hasCashScope }: BalanceFlowViewProps) {
  const t = useTranslations('store.analytics.balance');
  const labels = useBalanceLabels();

  const groups = BALANCE_PAYMENT_GROUPS.filter((group) => flow.collected.some((line) => line.group === group));
  const incomes = flow.movements.filter((line) => line.type === 'INCOME');
  const expenses = flow.movements.filter((line) => line.type === 'EXPENSE');

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <IndustrialCard tag={t('collected.title')} rev={formatCurrency(flow.collectedTotal)} contentClassName="p-3">
          {groups.length === 0 ? (
            <EmptyLine>{t('collected.empty')}</EmptyLine>
          ) : (
            <div className="divide-y divide-border/40">
              {groups.map((group) => (
                <dl key={group} className="py-1">
                  <BalanceLine label={labels.groupName(group)} value={formatCurrency(flow.collectedTotals[group])} strong />
                  {flow.collected
                    .filter((line) => line.group === group)
                    .map((line) => (
                      <BalanceLine
                        key={`${line.method}|${line.customKey ?? ''}`}
                        className="pl-3"
                        label={labels.methodName(line)}
                        note={t('collected.count', { count: line.count })}
                        value={formatCurrency(line.amount)}
                      />
                    ))}
                </dl>
              ))}
              <dl>
                <BalanceLine label={t('collected.total')} value={formatCurrency(flow.collectedTotal)} strong />
              </dl>
            </div>
          )}
        </IndustrialCard>

        <IndustrialCard tag={t('collected.byDayTitle')} contentClassName="p-3">
          {flow.collectedByDay.length === 0 ? (
            <EmptyLine>{t('collected.empty')}</EmptyLine>
          ) : (
            <dl className="divide-y divide-border/40">
              {flow.collectedByDay.map((day) => (
                <BalanceLine
                  key={day.day}
                  label={formatBalanceDay(day.day)}
                  note={BALANCE_PAYMENT_GROUPS.filter((group) => day[BALANCE_DAY_FIELD[group]] !== 0)
                    .map((group) => `${labels.groupName(group)}: ${formatCurrency(day[BALANCE_DAY_FIELD[group]])}`)
                    .join(' · ')}
                  value={formatCurrency(day.total)}
                />
              ))}
            </dl>
          )}
        </IndustrialCard>

        <IndustrialCard tag={t('refunds.title')} rev={formatCurrency(flow.refundsTotal)} contentClassName="p-3">
          {flow.refunds.length === 0 ? (
            <EmptyLine>{t('refunds.empty')}</EmptyLine>
          ) : (
            <dl className="divide-y divide-border/40">
              {flow.refunds.map((line) => (
                <BalanceLine
                  key={line.medium}
                  label={labels.mediumName(line.medium)}
                  note={t('refunds.count', { count: line.count })}
                  value={formatCurrency(line.amount)}
                />
              ))}
              <BalanceLine label={t('refunds.total')} value={formatCurrency(flow.refundsTotal)} strong />
            </dl>
          )}
        </IndustrialCard>

        <IndustrialCard tag={t('movements.title')} contentClassName="p-3">
          {flow.movements.length === 0 ? (
            <EmptyLine>{t('movements.empty')}</EmptyLine>
          ) : (
            <div className="divide-y divide-border/40">
              {[
                { key: 'INCOME', title: t('movements.incomes'), lines: incomes },
                { key: 'EXPENSE', title: t('movements.expenses'), lines: expenses },
              ]
                .filter((block) => block.lines.length > 0)
                .map((block) => (
                  <dl key={block.key} className="py-1">
                    <BalanceLine
                      label={block.title}
                      value={formatCurrency(block.lines.reduce((sum, line) => sum + line.amount, 0))}
                      strong
                    />
                    {block.lines.map((line) => (
                      <BalanceLine
                        key={`${line.category}|${line.betweenShifts}`}
                        className="pl-3"
                        label={labels.movementName(line)}
                        note={t('movements.count', { count: line.count })}
                        value={formatCurrency(line.amount)}
                      />
                    ))}
                  </dl>
                ))}
            </div>
          )}
        </IndustrialCard>
      </div>

      <IndustrialCard tag={t('differences.title')} contentClassName="p-3">
        {flow.differences.length === 0 ? (
          <EmptyLine>{t('differences.empty')}</EmptyLine>
        ) : (
          <BalanceDifferencesTable lines={flow.differences} />
        )}
      </IndustrialCard>

      <IndustrialCard tag={t('storeExpenses.title')} rev={hasCashScope ? null : formatCurrency(flow.storeExpensesTotal)} contentClassName="p-3">
        {hasCashScope ? (
          <EmptyLine>{t('storeExpenses.hiddenByScope')}</EmptyLine>
        ) : flow.storeExpenses.length === 0 ? (
          <EmptyLine>{t('storeExpenses.empty')}</EmptyLine>
        ) : (
          <dl className="divide-y divide-border/40">
            {flow.storeExpenses.map((line) => (
              <BalanceLine
                key={line.category}
                label={labels.categoryName(line.category)}
                note={t('storeExpenses.count', { count: line.count })}
                value={formatCurrency(line.amount)}
              />
            ))}
            <BalanceLine label={t('storeExpenses.total')} value={formatCurrency(flow.storeExpensesTotal)} strong />
          </dl>
        )}
      </IndustrialCard>
    </div>
  );
}
