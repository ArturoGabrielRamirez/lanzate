'use client';

import { PackageX } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import type { OrderStockAlertProps } from '@/features/sales/types/order-detail.types';

/**
 * Order Stock Alert
 *
 * Shown on the order detail when the sale left stock notes (point 11): units
 * sold from expired lots (confirmed by the cashier or taken after the goods
 * already left), lots / stock that couldn't cover the sale, or units of an
 * archived variant that a cancel or refund didn't put back.
 */
export function OrderStockAlert({ warnings }: OrderStockAlertProps) {
  const t = useTranslations('store.sales.stock');

  return (
    <BaseSurface variant="warning" padding="md" rounded="control" role="status" className="flex items-start gap-3">
      <PackageX className="size-5 mt-0.5 shrink-0 text-warning-text" />
      <div className="flex flex-col gap-1 min-w-0">
        <Text size="xs" tone="inherit" weight="semibold">{t('alertTitle')}</Text>
        <ul className="list-disc pl-4 flex flex-col gap-0.5">
          {warnings.map((warning, index) => (
            <li key={index}>
              <Text as="span" size="sm" tone="warning">
              {warning.code === 'EXPIRED_UNITS_SOLD'
                ? t(warning.confirmed ? 'warnings.expiredConfirmed' : 'warnings.expiredTaken', {
                    product: warning.productName,
                    count: warning.quantity,
                  })
                : warning.code === 'RESERVATIONS_UNCOVERED'
                ? t('warnings.reservationsUncovered', {
                    product: warning.productName,
                    count: warning.quantity,
                    orders: warning.saleNumbers.map((n) => `#${n}`).join(', '),
                  })
                : warning.code === 'ARCHIVED_VARIANT_NOT_RESTOCKED'
                ? t('warnings.archivedVariantNotRestocked', {
                    product: warning.productName,
                    count: warning.quantity,
                  })
                : t(warning.code === 'BATCHES_SHORT' ? 'warnings.batchesShort' : 'warnings.stockShort', {
                    product: warning.productName,
                    count: warning.quantity,
                  })}
              </Text>
            </li>
          ))}
        </ul>
      </div>
    </BaseSurface>
  );
}
