import { Calendar, MapPin, ShoppingBag } from 'lucide-react';

import type { DetailSummaryBadge, DetailSummaryCardProps } from '@/features/global/types/detail-summary-card.types';
import type { Translate } from '@/features/global/types/translate.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatSummaryDate } from '@/features/global/utils/format-summary-date';
import { splitCurrencyDecimals } from '@/features/global/utils/split-currency-decimals';
import type { Order } from '@/features/sales/types/order-detail.types';
import { lifecycleBadgeVariant, paymentBadgeVariant } from '@/features/sales/utils/order-status-display';

/**
 * Props of the summary card at the top of the order detail. `t` is the `orders` translator.
 * `hasActiveReservation` is true when the order's stock is held until a deadline.
 */
export function buildOrderSummary(order: Order, hasActiveReservation: boolean, t: Translate): DetailSummaryCardProps {
  const placed = order.placedAt ?? order.createdAt;
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const { main, decimals } = splitCurrencyDecimals(formatCurrency(order.total, 'es-AR', order.currency));

  const badges: DetailSummaryBadge[] = [
    { label: t(`lifecycleStatus.${order.lifecycleStatus}`), variant: lifecycleBadgeVariant(order.lifecycleStatus) },
    { label: t(`paymentStatus.${order.paymentStatus}`), variant: paymentBadgeVariant(order.paymentStatus) },
  ];
  badges.push({ label: t(`channel.${order.channel}`), variant: 'outline' });
  if (hasActiveReservation) {
    badges.push({ label: t('detail.summary.reservationActive'), variant: 'primary' });
  }

  return {
    tag: t('detail.summary.tag'),
    rev: formatSummaryDate(placed),
    title: t('detail.summary.orderTitle'),
    titleAccent: `#${order.saleNumber}`,
    subtitle: order.customerName ?? t('cardRow.unknownCustomer'),
    chip: t('detail.summary.customerChip'),
    badges,
    meta: [
      {
        icon: <Calendar />,
        value: new Date(placed).toLocaleString('es-AR', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
      order.branch ? { icon: <MapPin />, value: order.branch.name } : null,
      {
        icon: <ShoppingBag />,
        value: t('detail.summary.productsAndUnits', { products: order.items.length, units: totalUnits }),
      },
    ],
    figures: [{ label: t('detail.summary.total'), value: main, suffix: decimals || undefined }],
  };
}
