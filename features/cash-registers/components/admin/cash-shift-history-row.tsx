'use client';

import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import { CASH_SHIFT_HISTORY_BADGE_TONE } from '@/features/cash-registers/constants/cash-shift-history-status.constants';
import type { CashShiftHistoryRowProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { formatSignedMoney } from '@/features/cash-registers/utils/format-signed-money';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { DetailList, DetailListItem } from '@/features/global/components/detail-list/detail-list';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Money } from '@/features/global/components/money/money';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { Text } from '@/features/global/components/typography/text/text';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';

/**
 * One closed shift of the history (stage 13, spec §6.3): register, branch and
 * cashier; when it closed; and its three numbers (difference at the close,
 * later adjustments, explained difference). A shift closed without a count
 * shows "Sin conteo" instead of the differences. Stage 19: a closed
 * "choque sin conexión" carries a "Choque" badge.
 *
 * The row opens the shift's detail (eye) and expands to show the cash figures
 * behind those numbers: expected, counted (the corrected one when there is a
 * correction), and the three differences. The history does not read the
 * opening cash of a shift, so it is not part of the expanded area.
 */
export function CashShiftHistoryRow({ row, subdomain }: CashShiftHistoryRowProps) {
  const t = useTranslations('store.cashRegisters.history');
  const [expanded, setExpanded] = useState(false);

  const { closingDifference, adjustmentsTotal, explainedDifference, effectiveCountedCash } = row.difference;
  const notCounted = t('notCounted');
  const closingLabel = closingDifference === null ? notCounted : formatSignedMoney(closingDifference);
  const explainedLabel = explainedDifference === null ? notCounted : formatSignedMoney(explainedDifference);
  const adjustmentsLabel = adjustmentsTotal === 0 ? '—' : formatSignedMoney(adjustmentsTotal);
  const cashier = row.cashierName ?? t('unknownCashier');
  const closedAt = row.closedAt ? formatDisplayDateTime(row.closedAt) : t('stillOpen');
  const isAutoClosed = row.closeKind !== null && row.closeKind !== 'COUNTED';

  return (
    <IndustrialTableRow
      gridClassName={CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      <BaseCardHeader
        icon={
          <Avatar shape="square" size="md" alt={row.registerName}>
            <History className="size-5" />
          </Avatar>
        }
        title={<span className="text-sm font-medium">{t('shiftTitle', { register: row.registerName, branch: row.branchName })}</span>}
        description={
          <>
            <span className="block truncate text-xs text-muted-foreground">
              {t('shiftMeta', { cashier, date: formatDisplayDateTime(row.openedAt) })}
            </span>
            {/* Below md only the name column shows: keep the close and the explained difference readable here. */}
            <span className="block truncate text-xs text-muted-foreground md:hidden">
              {closedAt} · {t('explainedShort', { amount: explainedLabel })}
            </span>
            {(row.hasCorrection || isAutoClosed || row.isConflict || row.isOpen) && (
              <span className="mt-1 flex flex-wrap gap-1">
                {row.isOpen && <StatusBadge tone={CASH_SHIFT_HISTORY_BADGE_TONE.open} size="sm">{t('open')}</StatusBadge>}
                {row.isConflict && <StatusBadge tone={CASH_SHIFT_HISTORY_BADGE_TONE.conflict} size="sm">{t('conflict')}</StatusBadge>}
                {row.hasCorrection && <StatusBadge tone={CASH_SHIFT_HISTORY_BADGE_TONE.corrected} size="sm">{t('corrected')}</StatusBadge>}
                {isAutoClosed && <StatusBadge tone={CASH_SHIFT_HISTORY_BADGE_TONE.autoClosed} size="sm">{t('autoClosed')}</StatusBadge>}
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

      <BaseCardFooter align="center" className="gap-1.5">
        <ViewDetailsButton
          href={cashShiftDetailHref(subdomain, row.id)}
          size={ROW_ACTION_BUTTON_SIZE}
          variant={ROW_ACTION_BUTTON_VARIANT}
          data-row-interactive="true"
          onClick={(event) => event.stopPropagation()}
        />
        <ExpandToggleButton
          size={ROW_ACTION_BUTTON_SIZE}
          variant={ROW_ACTION_BUTTON_VARIANT}
          isExpanded={expanded}
          onToggle={(event) => {
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
          data-row-interactive="true"
        />
      </BaseCardFooter>

      <BaseCardExpandable>
        <DetailList className="bg-muted/30 px-4 py-2">
          <DetailListItem
            title={t('detail.expected')}
            value={row.closingExpectedCash === null ? notCounted : <Money amount={row.closingExpectedCash} />}
          />
          <DetailListItem
            title={t('detail.counted')}
            value={effectiveCountedCash === null ? notCounted : <Money amount={effectiveCountedCash} />}
          />
          <DetailListItem title={t('detail.closingDifference')} value={closingLabel} />
          <DetailListItem title={t('detail.adjustments')} value={adjustmentsTotal === 0 ? <Money amount={0} /> : formatSignedMoney(adjustmentsTotal)} />
          <DetailListItem title={t('detail.explainedDifference')} value={explainedLabel} />
        </DetailList>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
