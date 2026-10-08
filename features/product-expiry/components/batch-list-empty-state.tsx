/**
 * BatchListEmptyState Component
 *
 * Shown when getBatchesByStoreService returns an empty array.
 * Differentiates between "no results with filters" and "no batches at all".
 */

import { CalendarX2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import type { BatchListEmptyStateProps } from '@/features/product-expiry/types';

export function BatchListEmptyState({ hasFilters }: BatchListEmptyStateProps) {
  const t = useTranslations('store.productExpiry');

  return (
    <Item
      className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
      variant="default"
      layout="vertical"
      icon={<CalendarX2 className="h-4 w-4" />}
      label={hasFilters ? t('emptyState.noResults') : t('emptyState.noBatches')}
      description={hasFilters ? undefined : t('emptyState.noBatchesDescription')}
      iconVariant="primary"
      size="lg"
    />
  );
}
