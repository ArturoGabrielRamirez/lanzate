'use client';

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import type { ClosedShiftAdjustmentNoticeProps } from '@/features/sales/types/order-detail.types';

/**
 * Closed Shift Adjustment Notice
 *
 * Changing or voiding a payment of an already closed shift (cash registers
 * R6, §4.9, §6.2) doesn't touch the closed count: it's recorded as an
 * adjustment of that shift. The dialog says so before confirming.
 */
export function ClosedShiftAdjustmentNotice({ shift }: ClosedShiftAdjustmentNoticeProps) {
  const t = useTranslations('orders.detail.cash');
  const date = formatShiftOpenedAt(shift.openedAt);

  return (
    <BaseSurface variant="warning" padding="sm" rounded="control" role="status" className="flex gap-2">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-text" />
      <Text size="xs" tone="warning">
        {shift.cashierName
          ? t('closedShiftAdjustment', { cashier: shift.cashierName, date })
          : t('closedShiftAdjustmentNoCashier', { register: shift.registerName, date })}
      </Text>
    </BaseSurface>
  );
}
