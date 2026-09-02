'use client';

/**
 * SaleEventsPageContent Component
 *
 * Client component that manages the CreateSaleEventDialog open state.
 * Renders the page header with "Nueva campaña" button, filters, and the
 * RSC list subtree (Suspense + SaleEventListFetcher) passed as children
 * from the RSC page to keep server-component streaming intact.
 */

import { useState } from 'react';

import { Plus } from 'lucide-react';

import { CreateSaleEventDialog } from '@/features/sale-events/components/create-sale-event-dialog';
import { SaleEventFilters } from '@/features/sale-events/components/sale-event-filters';
import type { SaleEventsPageContentProps } from '@/features/sale-events/types';
import { Button } from '@/features/global/components/button/button';

export function SaleEventsPageContent({
  storeId,
  subdomain,
  children,
}: SaleEventsPageContentProps) {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Campañas</h1>
          <p className="text-sm text-muted-foreground">
            Administrá tus campañas de descuento
          </p>
        </div>
        <Button
          startIcon={<Plus className="size-4" />}
          onClick={() => setCreateOpen(true)}
        >
          Nueva campaña
        </Button>
      </div>

      {/* Filters */}
      <SaleEventFilters />

      {/* RSC list subtree — Suspense + SaleEventListFetcher from page.tsx */}
      {children}

      {/* Create dialog */}
      <CreateSaleEventDialog
        storeId={storeId}
        subdomain={subdomain}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
    </div>
  );
}
