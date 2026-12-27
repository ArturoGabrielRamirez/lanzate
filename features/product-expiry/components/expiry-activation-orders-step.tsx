'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { Text } from '@/features/global/components/typography/text/text';
import type { ExpiryActivationOrdersStepProps } from '@/features/product-expiry/types';
import {
  ORDER_PAYMENT_STATUS_TONE,
  ORDER_STATUS_FALLBACK_TONE,
} from '@/features/sales/constants/order-status-tone.constants';

const ORDERS_POINT_KEYS = ['ordersPoint1', 'ordersPoint2', 'ordersPoint3', 'ordersPoint4', 'ordersPoint5'] as const;

/**
 * Step 1 of the wizard, only when the product has open orders: what happens to them when the lots are
 * created (five points) and up to five of them with number and payment status. No client data or amounts.
 */
export function ExpiryActivationOrdersStep({ openOrders }: ExpiryActivationOrdersStepProps) {
  const t = useTranslations('store.productExpiry.activation');
  const tPaymentStatus = useTranslations('orders.paymentStatus');
  const hiddenOrders = Math.max(0, openOrders.count - openOrders.orders.length);

  return (
    <>
      <Item
        rounded="none"
        iconRounded="none"
        padding="sm"
        variant="warning"
        icon={<TriangleAlert />}
        iconVariant="warning"
        role="status"
        description={
          openOrders.reservedUnits > 0
            ? `${t('ordersDescription', { count: openOrders.count })} ${t('ordersReserved', { count: openOrders.reservedUnits })}`
            : t('ordersDescription', { count: openOrders.count })
        }
        descriptionClassName="whitespace-normal overflow-visible"
      />

      <div className="flex flex-col gap-1.5">
        {openOrders.orders.map((order) => (
          <div key={order.saleNumber} className="flex items-center gap-2">
            <Text size="xs" tone="warning" weight="medium" mono flush>
              #{String(order.saleNumber).padStart(4, '0')}
            </Text>
            <StatusBadge tone={ORDER_PAYMENT_STATUS_TONE[order.paymentStatus] ?? ORDER_STATUS_FALLBACK_TONE}>
              {tPaymentStatus(order.paymentStatus)}
            </StatusBadge>
          </div>
        ))}
        {hiddenOrders > 0 && (
          <Text size="xs" tone="warning" flush>
            {t('ordersMore', { count: hiddenOrders })}
          </Text>
        )}
      </div>

      <Text as="ul" size="xs" tone="warning" flush className="flex list-disc flex-col gap-1 pl-5">
        {ORDERS_POINT_KEYS.map((key) => (
          <Text as="li" key={key} size="inherit" tone="inherit" flush>
            {t(key)}
          </Text>
        ))}
      </Text>
    </>
  );
}
