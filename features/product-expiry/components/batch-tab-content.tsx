'use client';

import { useState } from 'react';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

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
