'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { CreateSaleEventDialog } from '@/features/sale-events/components/create-sale-event-dialog';
import { SaleEventFilters } from '@/features/sale-events/components/sale-event-filters';
import type { SaleEventsPageContentProps } from '@/features/sale-events/types';

/**
 * The toolbar slot of the campaigns page: the filters and, as the primary action, the "new
 * campaign" button with the dialog it opens (the dialog's open state lives here).
 */
export function SaleEventsPageContent({ storeId, subdomain }: SaleEventsPageContentProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const t = useTranslations('store.saleEvents');

  return (
    <>
      <SaleEventFilters
        primaryAction={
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
        }
      />

      <CreateSaleEventDialog
        storeId={storeId}
        subdomain={subdomain}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
    </>
  );
}
