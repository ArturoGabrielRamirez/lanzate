'use client';

/**
 * SaleEventListContainer Component
 *
 * Client component that receives the fetched event array and renders SaleEventsTable.
 * Shows an empty state when no events exist and no filters are active.
 */

import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import { SaleEventsTable } from '@/features/sale-events/components/sale-events-table';
import type { SaleEventListContainerProps } from '@/features/sale-events/types';

export function SaleEventListContainer({
  events,
  storeId,
  subdomain,
  hasFilters,
  expiredEventIds,
}: SaleEventListContainerProps) {
  const t = useTranslations('store.saleEvents');

  if (events.length === 0) {
    return (
      <Item
        className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
        variant="default"
        layout="vertical"
        icon={<Tag className="h-4 w-4" />}
        label={hasFilters ? t('emptyStateWithFilters') : t('emptyState')}
        iconVariant="primary"
        size="lg"
      />
    );
  }

  return (
    <SaleEventsTable
      events={events}
      storeId={storeId}
      subdomain={subdomain}
      expiredEventIds={expiredEventIds}
    />
  );
}
