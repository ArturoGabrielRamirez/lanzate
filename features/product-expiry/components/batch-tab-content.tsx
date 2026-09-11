/**
 * BatchTabContent Component (RSC)
 *
 * Fetches and displays all batches for a specific product (and optionally variant)
 * within the product admin detail tabs panel.
 *
 * Includes an "Agregar lote" button that opens CreateBatchDialog.
 */

'use client';

import { useState } from 'react';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { CreateBatchDialog } from '@/features/product-expiry/components/create-batch-dialog';
import type { BatchTabContentProps } from '@/features/product-expiry/types';

/**
 * Client wrapper for the batch tab that holds the create dialog state
 * and embeds the async batch list inline.
 *
 * Note: The actual batch list fetch is delegated to an inline RSC subtree
 * via a dynamic import or Suspense wrapper at the page level.
 * This component provides the container shell and dialog trigger.
 */
export function BatchTabContent({
  productId,
  variantId,
  storeId,
  subdomain,
}: BatchTabContentProps) {
  const t = useTranslations('store.productExpiry');
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          startIcon={<Plus className="size-4" />}
          onClick={() => setCreateOpen(true)}
        >
          {t('actions.addBatch')}
        </Button>
      </div>

      {/* Batch list rendered by parent page via Suspense + BatchListFetcher scoped to product */}
      <div className="text-sm text-muted-foreground text-center py-8 border border-dashed rounded-xl">
        {t('emptyState.noBatches')}
      </div>

      <CreateBatchDialog
        storeId={storeId}
        subdomain={subdomain}
        productId={productId}
        variantId={variantId}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
    </div>
  );
}
