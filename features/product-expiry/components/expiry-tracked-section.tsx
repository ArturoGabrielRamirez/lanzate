'use client';

import { Package, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table/industrial-table-shell';
import { CreateBatchDialog } from '@/features/product-expiry/components/create-batch-dialog';
import { ExpiryListFooter } from '@/features/product-expiry/components/expiry-list-footer';
import { ExpiryTrackedColumnHeader } from '@/features/product-expiry/components/expiry-tracked-column-header';
import { TrackedProductCardRow } from '@/features/product-expiry/components/tracked-product-card-row';
import type { ExpiryTrackedSectionProps, TrackedProductRow } from '@/features/product-expiry/types';

/**
 * The "Con seguimiento" list of the expiry page: one page of tracked products (already filtered,
 * sorted and paged on the server), each row with its lots, and the paginator as the last child so
 * it sits at the bottom of the page. "Agregar lote" of a row opens the create-lot dialog here.
 */
export function ExpiryTrackedSection({
  products,
  total,
  page,
  pageSize,
  isFiltered,
  storeId,
  subdomain,
  isOwnerOrAdmin,
  canManageStock,
}: ExpiryTrackedSectionProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const [selectedProduct, setSelectedProduct] = useState<TrackedProductRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  function handleAddBatch(product: TrackedProductRow) {
    setSelectedProduct(product);
    setDialogOpen(true);
  }

  return (
    <div className="flex grow flex-col gap-4">
      <div className="flex flex-1 flex-col">
        {products.length === 0 ? (
          <div data-testid="expiry-tracked-empty" className="flex flex-1 flex-col">
            <EmptyState
              icon={isFiltered ? <Search className="h-4 w-4" /> : <Package className="h-4 w-4" />}
              title={isFiltered ? t('searchNoResults') : t('empty')}
            />
          </div>
        ) : (
          <IndustrialTableShell>
            <ExpiryTrackedColumnHeader />
            <div className="flex flex-col divide-y divide-border">
              {products.map((product) => (
                <div key={product.id}>
                  <TrackedProductCardRow
                    product={product}
                    subdomain={subdomain}
                    isOwnerOrAdmin={isOwnerOrAdmin}
                    canManageStock={canManageStock}
                    onAddBatch={handleAddBatch}
                  />
                </div>
              ))}
            </div>
          </IndustrialTableShell>
        )}
      </div>

      {selectedProduct && (
        <CreateBatchDialog
          storeId={storeId}
          subdomain={subdomain}
          productId={selectedProduct.id}
          variants={selectedProduct.variants}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
      )}

      {/* Last child: the paginator sits at the bottom of the page */}
      <ExpiryListFooter total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
