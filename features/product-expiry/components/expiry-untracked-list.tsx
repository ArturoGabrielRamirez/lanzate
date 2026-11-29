'use client';

import { CheckCircle, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ExpiryListFooter } from '@/features/product-expiry/components/expiry-list-footer';
import { ExpiryUntrackedRow } from '@/features/product-expiry/components/expiry-untracked-row';
import type { ExpiryUntrackedListProps } from '@/features/product-expiry/types/expiry-list.types';

/**
 * The "Sin seguimiento" list of the expiry page: one page of products without expiry tracking
 * (paged on the server) in the industrial shell, and the paginator as the last child so it sits
 * at the bottom of the page. Says nothing matched when the search leaves no product.
 */
export function ExpiryUntrackedList({ products, total, page, pageSize, search, subdomain }: ExpiryUntrackedListProps) {
  const t = useTranslations('store.productExpiry.untrackedPanel');

  return (
    <div className="flex grow flex-col gap-4">
      <div className="flex flex-1 flex-col">
        {products.length === 0 ? (
          <EmptyState
            size="compact"
            icon={search ? <Search className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
            title={search ? t('searchNoResults') : t('allTracked')}
          />
        ) : (
          <IndustrialTableShell>
            <div className="flex flex-col divide-y divide-border">
              {products.map((product) => (
                <div key={product.id}>
                  <ExpiryUntrackedRow product={product} subdomain={subdomain} />
                </div>
              ))}
            </div>
          </IndustrialTableShell>
        )}
      </div>

      {/* Last child: the paginator sits at the bottom of the page */}
      <ExpiryListFooter total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
