'use client';

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { Text } from '@/features/global/components/typography/text/text';
import { useRefundCashCheck } from '@/features/sales/hooks/use-refund-cash-check';
import type { RefundCashSourceFieldProps } from '@/features/sales/types/order-detail.types';
import { isCashDrawerSourceDisabled } from '@/features/sales/utils/order-detail-cash';

import type { RefundCashSource } from '@prisma/client';

/**
 * Refund Cash Source Field
 *
 * Where the money of a local refund (or of the deposit given back when
 * cancelling) comes from (cash registers §6.2, §4.10): "Efectivo de la caja"
 * or "Fuera de la caja". Without an open shift the drawer is disabled with
 * its explanation, except for the owner, who refunds "sin caja". From the
 * drawer of an open shift, the R4 warning shows in yellow when the amount is
 * more than the cash expected; it never blocks. The caller only renders it
 * with cash registers on.
 */
export function RefundCashSourceField({ orderId, cashContext, value, onValueChange, amount, source }: RefundCashSourceFieldProps) {
  const t = useTranslations('orders.refund.cashSource');
  const drawerDisabled = isCashDrawerSourceDisabled(cashContext);
  const exceedsExpected = useRefundCashCheck({
    orderId,
    amount,
    enabled: value === 'CASH_DRAWER' && cashContext.openShift !== null,
    source,
  });

  return (
    <div className="flex flex-col gap-1.5">
      <Text size="xs" tone="inherit" weight="medium">{t('label')}</Text>
      <ToggleGroup<RefundCashSource>
        aria-label={t('label')}
        fullWidth="always"
        value={value}
        onValueChange={onValueChange}
        options={[
          { value: 'CASH_DRAWER', label: t('CASH_DRAWER'), disabled: drawerDisabled },
          { value: 'OUTSIDE_DRAWER', label: t('OUTSIDE_DRAWER') },
        ]}
      />
      {drawerDisabled && <Text size="caption">{t('noShift')}</Text>}
      {!drawerDisabled && cashContext.openShift === null && value === 'CASH_DRAWER' && (
        <Text size="caption">{t('ownerNoShift')}</Text>
      )}
      {exceedsExpected && (
        <BaseSurface variant="warning" padding="sm" rounded="md" role="status" className="flex gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-text" />
          <Text size="xs" tone="warning">{t('exceedsExpected')}</Text>
        </BaseSurface>
      )}
    </div>
  );
}
