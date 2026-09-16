/**
 * BatchListEmptyState Component
 *
 * Shown when getBatchesByStoreService returns an empty array.
 * Differentiates between "no results with filters" and "no batches at all".
 */

import { CalendarX2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { BatchListEmptyStateProps } from '@/features/product-expiry/types';

export function BatchListEmptyState({ hasFilters }: BatchListEmptyStateProps) {
  const t = useTranslations('store.productExpiry');

  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed bg-muted/30 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-100">
        <CalendarX2 className="size-7 text-orange-500" />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-foreground">
          {hasFilters
            ? t('emptyState.noResults')
            : t('emptyState.noBatches')}
        </p>
        {!hasFilters && (
          <p className="text-sm text-muted-foreground">
            {t('emptyState.noBatchesDescription')}
          </p>
        )}
      </div>
    </div>
  );
}
