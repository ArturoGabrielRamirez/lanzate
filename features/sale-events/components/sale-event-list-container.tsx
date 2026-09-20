'use client';

/**
 * SaleEventListContainer Component
 *
 * Client component that receives the fetched event array and renders SaleEventsTable.
 * Shows an empty state when no events exist and no filters are active.
 */

import { Tag } from 'lucide-react';

import { SaleEventsTable } from '@/features/sale-events/components/sale-events-table';
import type { SaleEventListContainerProps } from '@/features/sale-events/types';

export function SaleEventListContainer({
  events,
  storeId,
  subdomain,
  hasFilters,
  expiredEventIds,
}: SaleEventListContainerProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed bg-muted/30 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-100">
          <Tag className="size-7 text-orange-500" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            {hasFilters
              ? 'No se encontraron campañas con los filtros seleccionados.'
              : '¡Todavía no tenés campañas!'}
          </p>
          {!hasFilters && (
            <p className="text-sm text-muted-foreground">
              Creá una campaña para empezar a ofrecer descuentos.
            </p>
          )}
        </div>
      </div>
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
