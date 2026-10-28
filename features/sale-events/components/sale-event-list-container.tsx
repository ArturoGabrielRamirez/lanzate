'use client';

/**
 * SaleEventListContainer Component
 *
 * Client component that receives the fetched event array and renders SaleEventsTable.
 * Shows an empty state when no events exist and no filters are active.
 */

import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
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
      <EmptyState
        icon={<Tag className="h-4 w-4" />}
        title={hasFilters ? t('emptyStateWithFilters') : t('emptyState')}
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
