'use client';

import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DetailListSection } from '@/features/global/components/detail-list-section';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { OrderDetailItemsColumnHeader } from '@/features/sales/components/order-detail/order-detail-items-column-header';
import { OrderItemCardRow } from '@/features/sales/components/order-detail/order-item-card-row';
import type { OrderDetailItemsListProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailItemsList({ items, currency, subdomain, campaignNames }: OrderDetailItemsListProps) {
  const t = useTranslations('orders');

  const totalQty = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <DetailListSection
      icon={<ShoppingCart />}
      title={`${t('detail.itemsSection')} (${items.length})`}
      count={t('detail.qty', { count: totalQty })}
      header={<OrderDetailItemsColumnHeader />}
      isEmpty={items.length === 0}
      emptyState={
        <OrderDetailEmptyState icon={<ShoppingCart className="h-6 w-6 text-muted-foreground" />} text={t('detail.noItems')} />
      }
    >
      {items.map((item) => (
        <OrderItemCardRow key={item.id} item={item} currency={currency} subdomain={subdomain} campaignName={campaignNames[item.id] ?? null} />
      ))}
    </DetailListSection>
  );
}
