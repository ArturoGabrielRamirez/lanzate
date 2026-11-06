'use client';


import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { CreateBatchDialog } from '@/features/product-expiry/components/create-batch-dialog';
import type { BatchTabContentProps } from '@/features/product-expiry/types';

export function BatchTabContent({
  productId,
  variantId,
  storeId,
  subdomain,
  children,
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
          // Pulses for a few seconds when the person arrives from a link that points here (the stock pencil of a
          // product with expiry); the tabs wrapper says so with `data-arrived`. Without motion it is a still ring.
          className="group-data-[arrived=true]/arrival:animate-pulse group-data-[arrived=true]/arrival:ring-2 group-data-[arrived=true]/arrival:ring-primary group-data-[arrived=true]/arrival:ring-offset-2 group-data-[arrived=true]/arrival:ring-offset-background motion-reduce:animate-none"
        >
          {t('actions.addBatch')}
        </Button>
      </div>

      {children}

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
