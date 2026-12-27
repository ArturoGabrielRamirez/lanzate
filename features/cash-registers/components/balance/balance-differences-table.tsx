'use client';

import { useTranslations } from 'next-intl';

import { BALANCE_DIFFERENCES_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { BalanceDifferencesTableProps } from '@/features/cash-registers/types/cash-registers.types';
import { formatBalanceDay } from '@/features/cash-registers/utils/format-balance-day';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { IndustrialTableHeader, IndustrialTableRow, IndustrialTableShell } from '@/features/global/components/industrial-table';
import { Text } from '@/features/global/components/typography/text/text';

/**
 * Balance Differences Table (stage 17, spec §4.14)
 *
 * The differences per closing day, branch, register and cashier, with the
 * three numbers of the shift history added up (difference at the close, later
 * adjustments, explained difference). Shifts closed without a count are
 * counted apart ("sin conteo") because they add no difference; a corrected
 * count is marked. A row whose shifts were all closed without a count shows
 * "—" instead of a $0 that would read as a perfect close.
 */
export function BalanceDifferencesTable({ lines }: BalanceDifferencesTableProps) {
  const t = useTranslations('store.analytics.balance.differences');

  return (
    <IndustrialTableShell>
      <IndustrialTableHeader
        gridClassName={BALANCE_DIFFERENCES_ROW_GRID_CLASSNAME}
        columns={[
          { key: 'shift', label: t('columns.shift') },
          { key: 'closingDifference', label: t('columns.closingDifference') },
          { key: 'adjustments', label: t('columns.adjustments') },
          { key: 'explainedDifference', label: t('columns.explainedDifference') },
        ]}
      />
      <div className="flex flex-col divide-y divide-border">
        {lines.map((line) => {
          const allUncounted = line.uncountedShifts === line.shiftsCount;
          return (
            // The wrapper carries the divider: IndustrialTableRow's border-0 would cancel it
            <div key={`${line.day}|${line.branchName}|${line.registerName}|${line.cashierName ?? ''}`}>
              <IndustrialTableRow
                gridClassName={BALANCE_DIFFERENCES_ROW_GRID_CLASSNAME}
              >
                <BaseCardHeader
                  title={
                    <span className="text-sm font-medium">
                      {t('rowTitle', { day: formatBalanceDay(line.day), register: line.registerName, branch: line.branchName })}
                    </span>
                  }
                  description={
                    <>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t('rowMeta', { cashier: line.cashierName ?? t('unknownCashier'), count: line.shiftsCount })}
                      </span>
                      {/* Below md only this column shows: keep the explained difference readable here. */}
                      <span className="block truncate text-xs text-muted-foreground md:hidden">
                        {t('explainedShort', { amount: allUncounted ? '—' : formatSignedCash(line.explainedDifference) })}
                      </span>
                      {(line.uncountedShifts > 0 || line.correctionsCount > 0) && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {line.uncountedShifts > 0 && (
                            <Badge size="sm" variant="muted">
                              {t('uncounted', { count: line.uncountedShifts })}
                            </Badge>
                          )}
                          {line.correctionsCount > 0 && (
                            <Badge size="sm" variant="info">
                              {t('corrected', { count: line.correctionsCount })}
                            </Badge>
                          )}
                        </span>
                      )}
                    </>
                  }
                />
                <BaseCardContent className="hidden items-center justify-center md:flex">
                  <Text as="span" size="xs" mono tone="inherit">{allUncounted ? '—' : formatSignedCash(line.closingDifference)}</Text>
                </BaseCardContent>
                <BaseCardContent className="hidden items-center justify-center md:flex">
                  <Text as="span" size="xs" mono tone="inherit">
                    {line.adjustmentsTotal === 0 ? '—' : formatSignedCash(line.adjustmentsTotal)}
                  </Text>
                </BaseCardContent>
                <BaseCardContent className="hidden items-center justify-center md:flex">
                  <Text as="span" size="xs" mono tone="inherit" weight="semibold">
                    {allUncounted ? '—' : formatSignedCash(line.explainedDifference)}
                  </Text>
                </BaseCardContent>
              </IndustrialTableRow>
            </div>
          );
        })}
      </div>
    </IndustrialTableShell>
  );
}
