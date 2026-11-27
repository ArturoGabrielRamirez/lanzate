'use client';

import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashShiftHistoryRowProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Text } from '@/features/global/components/typography/text/text';

/**
 * One closed shift of the history (stage 13, spec §6.3): register, branch and
 * cashier; when it closed; and its three numbers (difference at the close,
 * later adjustments, explained difference). A shift closed without a count
 * shows "Sin conteo" instead of the differences. Stage 19: a closed
 * "choque sin conexión" carries a "Choque" badge.
 */
export function CashShiftHistoryRow({ row, subdomain }: CashShiftHistoryRowProps) {
  const t = useTranslations('store.cashRegisters.history');

  const { closingDifference, adjustmentsTotal, explainedDifference } = row.difference;
  const notCounted = t('notCounted');
  const closingLabel = closingDifference === null ? notCounted : formatSignedCash(closingDifference);
  const explainedLabel = explainedDifference === null ? notCounted : formatSignedCash(explainedDifference);
  const adjustmentsLabel = adjustmentsTotal === 0 ? '—' : formatSignedCash(adjustmentsTotal);
  const cashier = row.cashierName ?? t('unknownCashier');
  const closedAt = formatShiftOpenedAt(row.closedAt);

  return (
    <IndustrialTableRow gridClassName={CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={<History className="size-4 text-muted-foreground" />}
        title={<span className="text-sm font-medium">{t('shiftTitle', { register: row.registerName, branch: row.branchName })}</span>}
        description={
          <>
            <span className="block truncate text-xs text-muted-foreground">
              {t('shiftMeta', { cashier, date: formatShiftOpenedAt(row.openedAt) })}
            </span>
            {/* Below md only the name column shows: keep the close and the explained difference readable here. */}
            <span className="block truncate text-xs text-muted-foreground md:hidden">
              {closedAt} · {t('explainedShort', { amount: explainedLabel })}
            </span>
            {(row.hasCorrection || row.closeKind !== 'COUNTED' || row.isConflict) && (
              <span className="mt-1 flex flex-wrap gap-1">
                {row.isConflict && <Badge size="sm" variant="warning">{t('conflict')}</Badge>}
                {row.hasCorrection && <Badge size="sm" variant="info">{t('corrected')}</Badge>}
                {row.closeKind && row.closeKind !== 'COUNTED' && <Badge size="sm" variant="muted">{t('autoClosed')}</Badge>}
              </span>
            )}
          </>
        }
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <span className="text-xs tabular-nums">{closedAt}</span>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center xl:flex">
        <Text as="span" size="xs" mono tone="inherit">{closingLabel}</Text>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center xl:flex">
        <Text as="span" size="xs" mono tone="inherit">{adjustmentsLabel}</Text>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Text as="span" size="xs" mono tone="inherit" weight="semibold">{explainedLabel}</Text>
      </BaseCardContent>

      <BaseCardFooter align="center">
        <ViewDetailsButton href={cashShiftDetailHref(subdomain, row.id)} size="icon-xs" variant="ghost" />
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
