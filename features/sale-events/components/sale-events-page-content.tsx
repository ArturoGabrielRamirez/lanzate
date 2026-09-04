'use client';

import { useState } from 'react';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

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
  const t = useTranslations('store.saleEvents');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button
          startIcon={<Plus className="size-4" />}
          onClick={() => setCreateOpen(true)}
        >
          {t('newButton')}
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
