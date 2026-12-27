import { Clock, User, UserCheck } from 'lucide-react';

import {
  CASH_SHIFT_STATUS_MESSAGE_PREFIX,
  CASH_SHIFT_SUMMARY_MESSAGES as MESSAGES,
} from '@/features/cash-registers/constants/cash-shift-summary.constants';
import type { CashShiftDetail } from '@/features/cash-registers/types/cash-registers.types';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import type { DetailSummaryBadge, DetailSummaryCardProps } from '@/features/global/types/detail-summary-card.types';
import type { Translate } from '@/features/global/types/translate.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { splitCurrencyDecimals } from '@/features/global/utils/split-currency-decimals';

const STATUS_VARIANT = { OPEN: 'info', CLOSED: 'muted', CONFLICT: 'warning' } as const;

const money = (amount: number) => {
  const { main, decimals } = splitCurrencyDecimals(formatCurrency(amount));
  return { value: main, suffix: decimals || undefined };
};

/**
 * Props of the summary card at the top of the cash shift detail: the register, the branch, the
 * state, who and when, and the cash figures. `t` is the root translator (the message constants hold
 * the full keys). The date of the strip is the shift's pinned-time-zone one, the same on the server
 * and in the browser.
 */
export function buildCashShiftSummary(detail: CashShiftDetail, t: Translate): DetailSummaryCardProps {
  const { explainedDifference, effectiveCountedCash } = detail.difference;
  const isClosed = detail.closedAt !== null;
  const wasCorrected = detail.corrections.length > 0;

  const badges: DetailSummaryBadge[] = [
    { label: t(`${CASH_SHIFT_STATUS_MESSAGE_PREFIX}${detail.status}`), variant: STATUS_VARIANT[detail.status] },
  ];
  if (explainedDifference !== null && explainedDifference !== 0) {
    badges.push({ label: t(MESSAGES.WITH_DIFFERENCE), variant: 'warning' });
  }

  const notCounted = t(MESSAGES.NOT_COUNTED);

  return {
    tag: t(MESSAGES.TAG),
    rev: formatShiftOpenedAt(detail.openedAt),
    title: detail.registerName,
    subtitle: detail.branchName,
    badges,
    meta: [
      detail.cashierName
        ? { icon: <User />, label: t(MESSAGES.CASHIER), value: detail.cashierName }
        : { icon: <User />, label: t(MESSAGES.CASHIER), value: t(MESSAGES.UNKNOWN_PERSON), muted: true },
      { icon: <Clock />, label: t(MESSAGES.OPENED_AT), value: formatShiftOpenedAt(detail.openedAt) },
      detail.closedAt ? { icon: <Clock />, label: t(MESSAGES.CLOSED_AT), value: formatShiftOpenedAt(detail.closedAt) } : null,
      detail.closedByUserId && detail.closedByUserId !== detail.openedByUserId
        ? { icon: <UserCheck />, label: t(MESSAGES.CLOSED_BY), value: detail.closedByName ?? t(MESSAGES.UNKNOWN_PERSON) }
        : null,
    ],
    figures: isClosed
      ? [
          {
            label: t(MESSAGES.EXPECTED_CASH),
            ...(detail.closingExpectedCash === null ? { value: '—' } : money(detail.closingExpectedCash)),
          },
          {
            label: t(MESSAGES.COUNTED_CASH),
            ...(effectiveCountedCash === null ? { value: notCounted } : money(effectiveCountedCash)),
            caption: wasCorrected ? t(MESSAGES.CORRECTED_COUNT) : undefined,
          },
          {
            label: t(MESSAGES.EXPLAINED_DIFFERENCE),
            value: explainedDifference === null ? notCounted : formatSignedCash(explainedDifference),
          },
        ]
      : [{ label: t(MESSAGES.OPENING_COUNTED), ...money(detail.openingCountedCash) }],
  };
}
