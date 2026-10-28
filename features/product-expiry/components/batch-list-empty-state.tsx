/**
 * BatchListEmptyState Component
 *
 * Shown when getBatchesByStoreService returns an empty array.
 * Differentiates between "no results with filters" and "no batches at all".
 */

import { CalendarX2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import type { BatchListEmptyStateProps } from '@/features/product-expiry/types';

export function BatchListEmptyState({ hasFilters }: BatchListEmptyStateProps) {
  const t = useTranslations('store.productExpiry');

  return (
    <EmptyState
      icon={<CalendarX2 className="h-4 w-4" />}
      title={hasFilters ? t('emptyState.noResults') : t('emptyState.noBatches')}
      description={hasFilters ? undefined : t('emptyState.noBatchesDescription')}
    />
  );
}
