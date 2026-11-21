'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';


import { Button } from '@/features/global/components/button/button';
import { CreateSaleEventDialog } from '@/features/sale-events/components/create-sale-event-dialog';
import { SaleEventFilters } from '@/features/sale-events/components/sale-event-filters';
import type { SaleEventsPageContentProps } from '@/features/sale-events/types';

export function SaleEventsPageContent({
  storeId,
  subdomain,
  children,
}: SaleEventsPageContentProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const t = useTranslations('store.saleEvents');

  return (
    <div className="flex flex-col gap-6 grow">
      <div className="flex items-center justify-between gap-2">
        <SaleEventFilters className="flex-1" />
        <Button
          size="field"
          startIcon={<Plus className="size-4" />}
          onClick={() => setCreateOpen(true)}
          className="shrink-0"
          hideTextOnMobile
          aria-label={t('newButton')}
        >
          {t('newButton')}
        </Button>
      </div>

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
