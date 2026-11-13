'use client';

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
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
    <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <p className="text-sm text-amber-800 dark:text-amber-300">
        {shift.cashierName
          ? t('closedShiftAdjustment', { cashier: shift.cashierName, date })
          : t('closedShiftAdjustmentNoCashier', { register: shift.registerName, date })}
      </p>
    </div>
  );
}
