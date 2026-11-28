import { CASH_SHIFT_SUMMARY_MESSAGES as MESSAGES } from '@/features/cash-registers/constants/cash-shift-summary.constants';
import type { CashShiftDetail } from '@/features/cash-registers/types/cash-registers.types';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import type { StatTileProps } from '@/features/global/types/stat-tile.types';
import type { Translate } from '@/features/global/types/translate.types';

/**
 * The three tiles of the closing card, colored by meaning: a difference at the close is amber, the
 * later adjustments orange (muted when there are none) and the explained difference orange when it
 * is 0 (all explained) and red when something is still unexplained. Without a count they say so.
 * `t` is the root translator.
 */
export function buildCashShiftCloseTiles(detail: CashShiftDetail, t: Translate): StatTileProps[] {
  const { closingDifference, adjustmentsTotal, explainedDifference } = detail.difference;
  const notCounted = t(MESSAGES.NOT_COUNTED);

  return [
    {
      label: t(MESSAGES.CLOSING_DIFFERENCE),
      value: closingDifference === null ? notCounted : formatSignedCash(closingDifference),
      tone: closingDifference !== null && closingDifference !== 0 ? 'warning' : undefined,
    },
    {
      label: t(MESSAGES.ADJUSTMENTS_TOTAL),
      value: formatSignedCash(adjustmentsTotal),
      tone: adjustmentsTotal !== 0 ? 'primary' : undefined,
      dimmed: adjustmentsTotal === 0 || undefined,
    },
    {
      label: t(MESSAGES.EXPLAINED_DIFFERENCE),
      value: explainedDifference === null ? notCounted : formatSignedCash(explainedDifference),
      tone: explainedDifference === null ? undefined : explainedDifference === 0 ? 'primary' : 'destructive',
    },
  ];
}
